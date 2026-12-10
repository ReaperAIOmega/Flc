import { baseSkuPattern, categories, isCategory, photoKinds, qcStatuses, requestStatuses, uuidPattern } from "~/catalog";
import { sql } from "~/db";
import { isOwnerSignedIn, listRequests } from "~/ownerSession.server";
import { adminProductEditor, ownerGate } from "~/products.server";
import { listLeads } from "~/leads.server";

const requestStates: readonly string[] = requestStatuses;
const qcStates: readonly string[] = qcStatuses;
const imageKinds: readonly string[] = photoKinds;

export async function readOperations(id: string, offset: number) {
  const gate = ownerGate();
  if (gate !== "ready") return { state: gate } as const;
  try {
    const query = sql();
    const [products, requests, statuses, orders] = await Promise.all([
      query`select id, name, published from products order by name, id`,
      listRequests({ offset }),
      query`
        select request_id, status from flc_custom_order_status where request_id in
          (select id from custom_order_requests order by created_at desc, id desc limit 50 offset ${offset})
      `,
      query`select id, status, amount_cents, currency, created_at::text from flc_test_orders order by created_at desc limit 50`,
    ]);
    const productView = id ? await adminProductEditor(id) : null;
    const product = productView?.state === "ready" ? productView.product : null;
    const [catalog, skus, images] = product ? await Promise.all([
      query`select * from flc_catalog where product_id = ${id}`,
      query`select * from flc_skus where product_id = ${id} order by label nulls first, sku`,
      query`select r.* from flc_photo_reviews r join product_photos p on p.id = r.photo_id where p.product_id = ${id}`,
    ]) : [[], [], []];
    return { state: "ready", products, requests, statuses, orders,
      product, catalog: catalog[0], skus, images, missingProduct: Boolean(id && !product) } as const;
  } catch {
    return { state: "unavailable" } as const;
  }
}

const textField = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

function optionalInt(value: string, max: number) {
  if (!value) return null;
  if (!/^\d{1,8}$/.test(value) || Number(value) > max) throw new Error("Invalid number");
  return Number(value);
}

function optionalText(value: string, max: number) {
  if (value.length > max) throw new Error("Text field too long");
  return value || null;
}

export async function saveOperation(form: FormData) {
  if (!isOwnerSignedIn()) return false;
  const text = (name: string) => textField(form, name);
  const intent = text("intent");
  const id = text("id");
  if (!uuidPattern.test(id)) return false;
  const query = sql();

  if (intent === "request") {
    const status = text("status");
    if (!requestStates.includes(status)) return false;
    await query`
      insert into flc_custom_order_status (request_id, status) values (${id}, ${status})
      on conflict (request_id) do update set status = excluded.status, updated_at = now()
    `;
    return true;
  }

  if (intent === "photo") {
    const photoId = text("photoId");
    const kind = text("kind");
    const provenance = optionalText(text("provenance"), 500);
    const alt = optionalText(text("alt"), 250);
    const approved = text("approved") === "on";
    if (!uuidPattern.test(photoId) || !imageKinds.includes(kind) || !provenance || (approved && !alt)) return false;
    const rows = await query`
      insert into flc_photo_reviews (photo_id, kind, provenance, alt_text, approved)
      select id, ${kind}, ${provenance}, ${alt}, ${approved} from product_photos
      where id = ${photoId} and product_id = ${id}
      on conflict (photo_id) do update
      set kind = excluded.kind, provenance = excluded.provenance,
          alt_text = excluded.alt_text, approved = excluded.approved
      returning photo_id
    `;
    return rows.length === 1;
  }

  if (intent === "catalog") {
    const category = text("category");
    const qc = text("qc");
    if (!isCategory(category) || !qcStates.includes(qc)) return false;
    const geometry = optionalText(text("geometry"), 160);
    const dimensions = optionalText(text("dimensions"), 160);
    const approved = text("approved") === "on";
    if (approved && (!geometry || !dimensions || qc !== "passed")) return false;
    const customization = optionalText(text("customization"), 500);
    const productionTarget = optionalInt(text("productionTarget"), 999999);
    const productionNotes = optionalText(text("productionNotes"), 1000);
    await query`
      insert into flc_catalog (product_id, category, geometry, dimensions, customization, qc, approved, production_target, production_notes)
      values (${id}, ${category}, ${geometry}, ${dimensions}, ${customization}, ${qc}, ${approved}, ${productionTarget}, ${productionNotes})
      on conflict (product_id) do update set
        category = excluded.category, geometry = excluded.geometry, dimensions = excluded.dimensions,
        customization = excluded.customization, qc = excluded.qc, approved = excluded.approved,
        production_target = excluded.production_target, production_notes = excluded.production_notes
    `;
    return true;
  }

  if (intent === "base") {
    const next = text("sku");
    const prior = text("prior");
    if (!baseSkuPattern.test(next) || (prior && !baseSkuPattern.test(prior))) return false;
    const [, rows] = await query.transaction([
      query`select product_id from flc_catalog where product_id = ${id} for update`,
      prior ? query`
        update flc_skus set sku = ${next} || substr(sku, length(${prior}) + 1)
        where product_id = ${id} and (sku = ${prior} or sku like ${prior + "-%"})
          and exists (select 1 from flc_skus where product_id = ${id} and label is null and sku = ${prior})
          and exists (select 1 from flc_catalog where product_id = ${id} and category = ${categoryForSku(next)})
        returning sku
      ` : query`
        insert into flc_skus (sku, product_id)
        select ${next}, product_id from flc_catalog
        where product_id = ${id} and category = ${categoryForSku(next)}
        returning sku
      `,
    ]);
    return rows.length > 0;
  }

  if (intent === "variant") {
    const suffix = text("suffix").toUpperCase();
    const label = optionalText(text("label"), 120);
    const barcode = optionalText(text("barcode"), 64);
    const price = optionalInt(text("price"), 99_999_999);
    const cost = optionalInt(text("cost"), 99_999_999);
    const stock = optionalInt(text("stock"), 999999);
    const eventStock = optionalInt(text("eventStock"), 999999);
    if (!/^[A-Z0-9]{1,12}$/.test(suffix) || !label || price === 0 ||
        (barcode && !/^[A-Za-z0-9-]{3,64}$/.test(barcode)) ||
        (eventStock !== null && (stock === null || eventStock > stock))) return false;
    const [, rows] = await query.transaction([
      query`select product_id from flc_catalog where product_id = ${id} for update`,
      query`
        insert into flc_skus (sku, product_id, label, barcode, price_cents, cost_cents, stock, event_stock)
        select base.sku || '-' || ${suffix}, ${id}, ${label}, ${barcode}, ${price}, ${cost}, ${stock}, ${eventStock}
        from flc_skus base where base.product_id = ${id} and base.label is null
        on conflict (sku) do update set
          label = excluded.label, barcode = excluded.barcode, price_cents = excluded.price_cents,
          cost_cents = excluded.cost_cents, stock = excluded.stock, event_stock = excluded.event_stock
        where flc_skus.product_id = excluded.product_id and flc_skus.label is not null
        returning sku
      `,
    ]);
    return rows.length === 1;
  }
  return false;
}

function categoryForSku(sku: string) {
  const code = sku.replace(/^FLC-(TMP-)?/, "").split("-")[0];
  return Object.entries(categories).find(([, category]) => category.code === code)?.[0];
}

export async function operationsExport(kind: string, offset = 0): Promise<{ headers: string[]; rows: Record<string, unknown>[] } | null> {
  if (!isOwnerSignedIn()) return null;
  if (kind === "leads") return {
    headers: ["id", "email", "marketingConsent", "marketingConsentAt", "joined"],
    rows: (await listLeads({ offset, limit: 50 })).leads.map((row) => ({ ...row })),
  };
  if (kind === "requests-page") return {
    headers: ["id", "name", "email", "phone", "occasion", "neededBy", "details", "marketingConsent", "marketingConsentAt", "received"],
    rows: (await listRequests({ offset, limit: 50 })).requests.map((row) => ({ ...row })),
  };
  const query = sql();
  if (kind === "requests") return {
    headers: ["id", "name", "email", "phone", "occasion", "needed_by", "status", "created_at"],
    rows: await query`
      select r.id, r.name, r.email, r.phone, r.occasion, r.needed_by,
        coalesce(s.status, 'new') as status, r.created_at
      from custom_order_requests r left join flc_custom_order_status s on s.request_id = r.id
      order by r.created_at desc, r.id
    `,
  };
  if (kind === "test-orders") return {
    headers: ["id", "status", "amount_cents", "currency", "created_at", "lines"],
    rows: (await query`select id, status, amount_cents, currency, created_at, lines from flc_test_orders order by created_at desc`)
      .map((row) => ({ ...row, lines: JSON.stringify(row.lines) })),
  };
  if (kind === "catalog") return {
    headers: ["id", "name", "qr_path", "category", "geometry", "dimensions", "customization", "qc", "published",
      "approved", "visible", "production_target", "production_notes", "currency", "sku", "label", "barcode",
      "price_cents", "cost_cents", "margin_cents", "stock", "event_stock", "online_stock"],
    rows: await query`
      select p.id, p.name, '/collections/' || p.slug as qr_path, c.category, c.geometry, c.dimensions, c.customization, c.qc,
        p.published, c.approved, visible.id is not null as visible, c.production_target, c.production_notes,
        p.currency, s.sku, s.label, s.barcode, s.price_cents, s.cost_cents, s.price_cents - s.cost_cents as margin_cents,
        s.stock, s.event_stock, s.stock - s.event_stock as online_stock
      from products p left join flc_catalog c on c.product_id = p.id
      left join flc_skus s on s.product_id = p.id left join flc_public_products visible on visible.id = p.id
      order by p.name, p.id, s.sku
    `,
  };
  return null;
}
