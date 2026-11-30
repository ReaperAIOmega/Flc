import { randomUUID } from "node:crypto";

import { getRequest } from "@tanstack/react-start/server";

import type {
  AdminProductDetail,
  AdminProductEditorView,
  AdminProductSummary,
  AdminProductsView,
  Currency,
  PublicPhoto,
  PublicProduct,
} from "~/products";
import { isCollection, isCurrency } from "~/products";
import { clientAddressKey, safeError } from "~/customOrders.server";
import { sql } from "~/db";
import { deleteFile, putFile, storageConfigured } from "~/files";
import { isOwnerConfigured, isOwnerSignedIn, markOwnerPrivate } from "~/ownerSession.server";

/**
 * Server-only side of the owner's product manager: the tables, the owner gate,
 * the validation, the photo bucket and the queries.
 *
 * Every owner query and write checks the session here, at the boundary, so the
 * page's own gate is not the only one. Public queries are scoped to
 * `published = true` at the same boundary. Nothing in this file is imported by
 * browser code.
 */

/** A form body as the API routes hand it over. Files arrive as `File` objects. */
export type FormBody = { get(name: string): unknown; getAll(name: string): unknown[] };

/** What a write reports back so the route can render it or redirect. */
export type WriteResult =
  | { ok: true; id: string; slug: string }
  | { ok: false; status: number; message: string; details?: string[] };

const MAX_PHOTOS = 6;
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
const MAX_NAME = 120;
const MAX_DESCRIPTION = 2000;
const MAX_PRICE_CENTS = 99_999_999;
const UUID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Product writes are bounded exactly like the intake form: per address, and overall. */
const WRITE_LIMIT_MAX = 60;
const WRITE_LIMIT_WINDOW_MINUTES = 60;
const GLOBAL_WRITE_LIMIT_MAX = 300;
const GLOBAL_WRITE_KEY = "global:all-product-writes";

let schemaReady: Promise<void> | undefined;

/** Creates the product tables, once per server process. */
export const ensureProductSchema = (): Promise<void> => {
  schemaReady ??= (async () => {
    const query = sql();
    await query`
      create table if not exists products (
        id uuid primary key default gen_random_uuid(),
        name text not null,
        slug text not null unique,
        price_cents integer not null default 0,
        currency text not null default 'USD',
        description text not null default '',
        collection text not null,
        published boolean not null default false,
        event_stock boolean not null default false,
        stock_count integer,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      )
    `;
    await query`
      create table if not exists product_photos (
        id uuid primary key default gen_random_uuid(),
        product_id uuid not null references products(id) on delete cascade,
        storage_key text not null,
        sort_order integer not null default 0,
        alt_text text not null default ''
      )
    `;
    await query`
      create index if not exists product_photos_product_order
        on product_photos (product_id, sort_order)
    `;
    await query`
      create table if not exists product_write_rate_limits (
        ip_hash text not null,
        created_at timestamptz not null default now()
      )
    `;
    await query`
      create index if not exists product_write_rate_limits_ip_time
        on product_write_rate_limits (ip_hash, created_at)
    `;
  })().catch((error) => {
    schemaReady = undefined;
    throw error;
  });
  return schemaReady;
};

/** The owner gate, identical to the requests page: shut, signed out, or through. */
export type OwnerGate = "not-configured" | "signed-out" | "ready";

export const ownerGate = (): OwnerGate => {
  markOwnerPrivate();
  if (!isOwnerConfigured()) return "not-configured";
  if (!isOwnerSignedIn()) return "signed-out";
  return "ready";
};

/** Throws unless a verified owner session is on this request. */
const requireOwner = (): void => {
  if (!isOwnerConfigured() || !isOwnerSignedIn()) throw new Error("owner session required");
};

/** Counts one write against this address and against all writes, then says if it is over. */
const overWriteLimit = async (addressKey: string): Promise<"ok" | "address" | "global"> => {
  await ensureProductSchema();
  const query = sql();
  await query`
    insert into product_write_rate_limits (ip_hash)
    values (${addressKey}), (${GLOBAL_WRITE_KEY})
  `;
  const [recent] = await query`
    select
      count(*) filter (where ip_hash = ${addressKey})::int as attempts,
      count(*) filter (where ip_hash = ${GLOBAL_WRITE_KEY})::int as total_attempts
    from product_write_rate_limits
    where ip_hash in (${addressKey}, ${GLOBAL_WRITE_KEY})
      and created_at > now() - ${`${WRITE_LIMIT_WINDOW_MINUTES} minutes`}::interval
  `;
  await query`delete from product_write_rate_limits where created_at < now() - interval '2 days'`;
  if (Number(recent?.total_attempts ?? 0) > GLOBAL_WRITE_LIMIT_MAX) return "global";
  if (Number(recent?.attempts ?? 0) > WRITE_LIMIT_MAX) return "address";
  return "ok";
};

const limitedMessage = (limit: "address" | "global"): string =>
  limit === "address"
    ? "Too many product changes from this connection. Please wait an hour and try again."
    : "The product manager is very busy right now. Please try again a little later.";

/* ------------------------------------------------------------------ *
 * Photos: what arrives, what is stored, what is served back
 * ------------------------------------------------------------------ */

type PreparedPhoto = { bytes: Uint8Array; contentType: string; extension: string };

/** Identifies a real JPEG, PNG or WebP from its first bytes — never the client's claim. */
const sniffImage = (bytes: Uint8Array): Omit<PreparedPhoto, "bytes"> | null => {
  const at = (offset: number, value: number): boolean => bytes[offset] === value;
  if (bytes.length > 3 && at(0, 0xff) && at(1, 0xd8) && at(2, 0xff)) {
    return { contentType: "image/jpeg", extension: "jpg" };
  }
  if (
    bytes.length > 8 &&
    at(0, 0x89) &&
    at(1, 0x50) &&
    at(2, 0x4e) &&
    at(3, 0x47) &&
    at(4, 0x0d) &&
    at(5, 0x0a) &&
    at(6, 0x1a) &&
    at(7, 0x0a)
  ) {
    return { contentType: "image/png", extension: "png" };
  }
  if (
    bytes.length > 12 &&
    at(0, 0x52) &&
    at(1, 0x49) &&
    at(2, 0x46) &&
    at(3, 0x46) &&
    at(8, 0x57) &&
    at(9, 0x45) &&
    at(10, 0x42) &&
    at(11, 0x50)
  ) {
    return { contentType: "image/webp", extension: "webp" };
  }
  return null;
};

const isUploadedFile = (value: unknown): value is File =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as File).arrayBuffer === "function" &&
  typeof (value as File).size === "number" &&
  typeof (value as File).name === "string";

/** Reads the chosen photos, refusing anything that is not a JPEG, PNG or WebP under 8 MB. */
const readPhotos = async (
  form: FormBody
): Promise<{ photos: PreparedPhoto[]; errors: string[] }> => {
  const errors: string[] = [];
  const photos: PreparedPhoto[] = [];
  const chosen = form.getAll("photos").filter(isUploadedFile).filter((file) => file.size > 0);

  for (const file of chosen) {
    if (photos.length >= MAX_PHOTOS) {
      errors.push(`Please choose at most ${MAX_PHOTOS} photos.`);
      break;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      errors.push(
        `${file.name || "That photo"} is larger than 8 MB. Please use a smaller copy of that photo.`
      );
      continue;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const kind = sniffImage(bytes);
    if (!kind) {
      errors.push(
        `${file.name || "That file"} is not a JPEG, PNG or WebP image. Please choose a JPEG, PNG or WebP photo.`
      );
      continue;
    }
    photos.push({ bytes, ...kind });
  }

  return { photos, errors };
};

/** The content type to serve one stored photo with, from the extension it was saved under. */
export const contentTypeForKey = (key: string): string => {
  if (key.endsWith(".png")) return "image/png";
  if (key.endsWith(".webp")) return "image/webp";
  return "image/jpeg";
};

/* ------------------------------------------------------------------ *
 * Validation
 * ------------------------------------------------------------------ */

type ProductInput = {
  name: string;
  priceCents: number;
  currency: Currency;
  description: string;
  collection: string;
  published: boolean;
  eventStock: boolean;
  stockCount: number | null;
};

const asText = (form: FormBody, key: string): string => {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
};

const asToggled = (form: FormBody, key: string): boolean => form.get(key) === "on";

/** "185", "185.5", "$1,850.00" all become cents. Anything else is a readable error. */
const parsePriceCents = (raw: string): number | null => {
  const cleaned = raw.replace(/[$,\s]/g, "");
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(cleaned)) return null;
  const cents = Math.round(Number(cleaned) * 100);
  return cents > 0 && cents <= MAX_PRICE_CENTS ? cents : null;
};

const readProductInput = (
  form: FormBody
): { input: ProductInput; errors: string[] } => {
  const errors: string[] = [];

  const name = asText(form, "name");
  if (name.length < 1) errors.push("Please give the piece a name.");
  else if (name.length > MAX_NAME) errors.push(`Please keep the name under ${MAX_NAME} characters.`);

  const priceCents = parsePriceCents(asText(form, "price"));
  if (priceCents === null) {
    errors.push("Please enter the price as a number, for example 185 or 185.00.");
  }

  const collection = asText(form, "collection");
  if (!isCollection(collection)) errors.push("Please choose one of the five collections.");

  const currencyRaw = asText(form, "currency") || "USD";
  if (!isCurrency(currencyRaw)) errors.push("Please choose US dollars, Canadian dollars, pounds or euros.");
  const currency: Currency = isCurrency(currencyRaw) ? currencyRaw : "USD";

  const description = asText(form, "description");
  if (description.length > MAX_DESCRIPTION) {
    errors.push(`Please keep the description under ${MAX_DESCRIPTION} characters.`);
  }

  const stockRaw = asText(form, "stockCount");
  let stockCount: number | null = null;
  if (stockRaw.length > 0) {
    if (!/^\d{1,5}$/.test(stockRaw)) errors.push("The stock count must be a whole number, or left blank.");
    else stockCount = Number(stockRaw);
  }

  return {
    input: {
      name,
      priceCents: priceCents ?? 0,
      currency,
      description,
      collection: isCollection(collection) ? collection : "Signature",
      published: asToggled(form, "published"),
      eventStock: asToggled(form, "eventStock"),
      stockCount,
    },
    errors,
  };
};

/** A URL-safe slug from the name, with a numeric suffix when that slug is taken. */
const slugify = (name: string): string => {
  const base = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return base || "piece";
};

const uniqueSlug = async (name: string): Promise<string> => {
  const base = slugify(name);
  const query = sql();
  let candidate = base;
  for (let suffix = 2; suffix < 200; suffix += 1) {
    const [taken] = await query`select 1 as one from products where slug = ${candidate} limit 1`;
    if (!taken) return candidate;
    candidate = `${base}-${suffix}`;
  }
  return `${base}-${randomUUID().slice(0, 8)}`;
};

/* ------------------------------------------------------------------ *
 * Owner queries
 * ------------------------------------------------------------------ */

const mapSummary = (row: Record<string, unknown>): AdminProductSummary => ({
  id: String(row.id),
  name: String(row.name),
  slug: String(row.slug),
  priceCents: Number(row.price_cents ?? 0),
  currency: String(row.currency ?? "USD"),
  collection: String(row.collection),
  published: row.published === true,
  eventStock: row.event_stock === true,
  stockCount: row.stock_count === null || row.stock_count === undefined ? null : Number(row.stock_count),
  photoCount: Number(row.photo_count ?? 0),
  updated: String(row.updated ?? ""),
});

/** Every product, published or not, newest first. Owner only. */
export const adminProductsView = async (): Promise<AdminProductsView> => {
  const gate = ownerGate();
  if (gate !== "ready") return { state: gate };

  try {
    await ensureProductSchema();
    const rows = await sql()`
      select
        p.id, p.name, p.slug, p.price_cents, p.currency, p.collection,
        p.published, p.event_stock, p.stock_count,
        to_char(p.updated_at at time zone 'America/New_York', 'Mon DD, YYYY') as updated,
        (select count(*)::int from product_photos ph where ph.product_id = p.id) as photo_count
      from products p
      order by p.created_at desc, p.id desc
    `;
    return { state: "signed-in", products: rows.map(mapSummary) };
  } catch (error) {
    console.error("products could not be listed", safeError(error));
    return { state: "unavailable" };
  }
};

/** One product with its photos, for the edit form. Owner only. */
export const adminProductEditor = async (id: string): Promise<AdminProductEditorView> => {
  const gate = ownerGate();
  if (gate !== "ready") return { state: gate };
  if (!UUID_SHAPE.test(id)) return { state: "not-found" };

  try {
    await ensureProductSchema();
    const query = sql();
    const [row] = await query`
      select id, name, slug, price_cents, currency, description, collection,
             published, event_stock, stock_count
      from products where id = ${id}::uuid limit 1
    `;
    if (!row) return { state: "not-found" };

    const photos = await query`
      select id, alt_text from product_photos
      where product_id = ${id}::uuid
      order by sort_order asc, id asc
    `;

    const product: AdminProductDetail = {
      id: String(row.id),
      name: String(row.name),
      slug: String(row.slug),
      priceCents: Number(row.price_cents ?? 0),
      currency: String(row.currency ?? "USD"),
      description: String(row.description ?? ""),
      collection: String(row.collection),
      published: row.published === true,
      eventStock: row.event_stock === true,
      stockCount:
        row.stock_count === null || row.stock_count === undefined ? null : Number(row.stock_count),
      photos: photos.map((photo) => ({
        id: String(photo.id),
        alt: String(photo.alt_text ?? ""),
      })),
    };
    return { state: "ready", product };
  } catch (error) {
    console.error("product could not be read", safeError(error));
    return { state: "unavailable" };
  }
};

/* ------------------------------------------------------------------ *
 * Writes — owner only, each one rate limited
 * ------------------------------------------------------------------ */

const gateWrite = async (addressKey: string): Promise<WriteResult | null> => {
  requireOwner();
  await ensureProductSchema();
  if (!storageConfigured()) {
    return {
      ok: false,
      status: 503,
      message:
        "Photo storage is not set up on this site yet, so nothing was saved. The owner can add it in the site's settings.",
    };
  }
  const limit = await overWriteLimit(addressKey);
  if (limit !== "ok") return { ok: false, status: 429, message: limitedMessage(limit) };
  return null;
};

/** Creates one product with its first photos. */
export const createProduct = async (form: FormBody, addressKey: string): Promise<WriteResult> => {
  try {
    const gated = await gateWrite(addressKey);
    if (gated) return gated;

    const { input, errors } = readProductInput(form);
    const { photos, errors: photoErrors } = await readPhotos(form);
    const allErrors = [...errors, ...photoErrors];
    if (photos.length === 0 && photoErrors.length === 0) {
      allErrors.push("Please add at least one photo of the piece.");
    }
    if (allErrors.length > 0) {
      return {
        ok: false,
        status: 400,
        message: "This piece was not saved. Please check the details below.",
        details: allErrors,
      };
    }

    const id = randomUUID();
    const uploaded: string[] = [];
    try {
      for (const photo of photos) {
        const key = `products/${id}/${randomUUID()}.${photo.extension}`;
        await putFile(key, photo.bytes, photo.contentType);
        uploaded.push(key);
      }
    } catch (error) {
      console.error("photo upload failed", safeError(error));
      await Promise.allSettled(uploaded.map((key) => deleteFile(key)));
      return {
        ok: false,
        status: 503,
        message:
          "The photo storage could not be reached, so nothing was saved. Please try again in a moment — the details you typed are still on this page.",
      };
    }

    const query = sql();
    let slug = "";
    try {
      slug = await uniqueSlug(input.name);
      await query`
        insert into products (
          id, name, slug, price_cents, currency, description, collection,
          published, event_stock, stock_count
        ) values (
          ${id}::uuid, ${input.name}, ${slug}, ${input.priceCents}, ${input.currency},
          ${input.description}, ${input.collection}, ${input.published},
          ${input.eventStock}, ${input.stockCount}
        )
      `;
      for (const [index, key] of uploaded.entries()) {
        await query`
          insert into product_photos (product_id, storage_key, sort_order, alt_text)
          values (${id}::uuid, ${key}, ${index}, ${input.name})
        `;
      }
    } catch (error) {
      console.error("product could not be saved", safeError(error));
      await query`delete from products where id = ${id}::uuid`.catch(() => undefined);
      await Promise.allSettled(uploaded.map((key) => deleteFile(key)));
      return {
        ok: false,
        status: 500,
        message: "This piece could not be saved just now. Nothing was kept — please try again.",
      };
    }

    return { ok: true, id, slug };
  } catch (error) {
    console.error("product create failed", safeError(error));
    return {
      ok: false,
      status: 500,
      message: "This piece could not be saved just now. Please try again in a moment.",
    };
  }
};

/** Saves the form's fields, and any newly chosen photos, onto an existing product. */
export const updateProduct = async (
  id: string,
  form: FormBody,
  addressKey: string
): Promise<WriteResult> => {
  try {
    const gated = await gateWrite(addressKey);
    if (gated) return gated;
    if (!UUID_SHAPE.test(id)) {
      return { ok: false, status: 404, message: "That piece could not be found." };
    }

    const query = sql();
    const [existing] = await query`
      select id, slug, name from products where id = ${id}::uuid limit 1
    `;
    if (!existing) return { ok: false, status: 404, message: "That piece could not be found." };

    const { input, errors } = readProductInput(form);
    const { photos, errors: photoErrors } = await readPhotos(form);
    const allErrors = [...errors, ...photoErrors];
    if (allErrors.length > 0) {
      return {
        ok: false,
        status: 400,
        message: "This piece was not saved. Please check the details below.",
        details: allErrors,
      };
    }

    const [counted] = await query`
      select count(*)::int as total from product_photos where product_id = ${id}::uuid
    `;
    const existingPhotos = Number(counted?.total ?? 0);
    if (existingPhotos + photos.length > MAX_PHOTOS) {
      return {
        ok: false,
        status: 400,
        message: "This piece was not saved.",
        details: [
          `A piece can have at most ${MAX_PHOTOS} photos, and it already has ${existingPhotos}. Please remove one before adding another.`,
        ],
      };
    }

    const uploaded: string[] = [];
    try {
      for (const photo of photos) {
        const key = `products/${id}/${randomUUID()}.${photo.extension}`;
        await putFile(key, photo.bytes, photo.contentType);
        uploaded.push(key);
      }
    } catch (error) {
      console.error("photo upload failed", safeError(error));
      await Promise.allSettled(uploaded.map((key) => deleteFile(key)));
      return {
        ok: false,
        status: 503,
        message:
          "The photo storage could not be reached, so the new photos were not saved. Nothing on this piece was changed.",
      };
    }

    try {
      await query`
        update products set
          name = ${input.name},
          price_cents = ${input.priceCents},
          currency = ${input.currency},
          description = ${input.description},
          collection = ${input.collection},
          published = ${input.published},
          event_stock = ${input.eventStock},
          stock_count = ${input.stockCount},
          updated_at = now()
        where id = ${id}::uuid
      `;
      await query`
        update product_photos set alt_text = ${input.name} where product_id = ${id}::uuid
      `;
      let nextOrder = existingPhotos;
      for (const key of uploaded) {
        await query`
          insert into product_photos (product_id, storage_key, sort_order, alt_text)
          values (${id}::uuid, ${key}, ${nextOrder}, ${input.name})
        `;
        nextOrder += 1;
      }
    } catch (error) {
      console.error("product could not be updated", safeError(error));
      await Promise.allSettled(uploaded.map((key) => deleteFile(key)));
      return {
        ok: false,
        status: 500,
        message: "This piece could not be saved just now. Nothing was changed — please try again.",
      };
    }

    return { ok: true, id, slug: String(existing.slug) };
  } catch (error) {
    console.error("product update failed", safeError(error));
    return {
      ok: false,
      status: 500,
      message: "This piece could not be saved just now. Please try again in a moment.",
    };
  }
};

/** Removes one photo from a piece, object and row. */
export const deleteProductPhoto = async (
  id: string,
  photoId: string,
  addressKey: string
): Promise<WriteResult> => {
  try {
    const gated = await gateWrite(addressKey);
    if (gated) return gated;
    if (!UUID_SHAPE.test(id) || !UUID_SHAPE.test(photoId)) {
      return { ok: false, status: 404, message: "That photo could not be found." };
    }

    const query = sql();
    const [photo] = await query`
      select id, storage_key from product_photos
      where id = ${photoId}::uuid and product_id = ${id}::uuid
      limit 1
    `;
    if (!photo) return { ok: false, status: 404, message: "That photo could not be found." };

    const [product] = await query`select slug from products where id = ${id}::uuid limit 1`;
    await query`delete from product_photos where id = ${photoId}::uuid`;
    try {
      await deleteFile(String(photo.storage_key));
    } catch (error) {
      // The row is gone either way; a stray object is reported, never silently ignored.
      console.error("photo object could not be deleted", safeError(error));
    }
    return { ok: true, id, slug: String(product?.slug ?? "") };
  } catch (error) {
    console.error("photo delete failed", safeError(error));
    return {
      ok: false,
      status: 500,
      message: "That photo could not be removed just now. Please try again.",
    };
  }
};

/** Deletes a piece outright, along with its photo rows and stored objects. */
export const deleteProduct = async (id: string, addressKey: string): Promise<WriteResult> => {
  try {
    const gated = await gateWrite(addressKey);
    if (gated) return gated;
    if (!UUID_SHAPE.test(id)) {
      return { ok: false, status: 404, message: "That piece could not be found." };
    }

    const query = sql();
    const [existing] = await query`select slug from products where id = ${id}::uuid limit 1`;
    if (!existing) return { ok: false, status: 404, message: "That piece could not be found." };

    const photos = await query`
      select storage_key from product_photos where product_id = ${id}::uuid
    `;
    await query`delete from product_photos where product_id = ${id}::uuid`;
    await query`delete from products where id = ${id}::uuid`;

    for (const photo of photos) {
      try {
        await deleteFile(String(photo.storage_key));
      } catch (error) {
        console.error("photo object could not be deleted", safeError(error));
      }
    }

    return { ok: true, id, slug: String(existing.slug) };
  } catch (error) {
    console.error("product delete failed", safeError(error));
    return {
      ok: false,
      status: 500,
      message: "That piece could not be deleted just now. Please try again.",
    };
  }
};

/** The address key for a write, from the platform's own proxy — never the client's claim. */
export const addressKeyFor = (request: Request): string => clientAddressKey(request.headers);

/** The address key of the request in flight, for callers that have no Request handy. */
export const currentAddressKey = (): string => addressKeyFor(getRequest());

/* ------------------------------------------------------------------ *
 * Public queries — always scoped to published pieces
 * ------------------------------------------------------------------ */

const groupRows = (rows: Record<string, unknown>[]): PublicProduct[] => {
  const byId = new Map<string, PublicProduct>();
  for (const row of rows) {
    const id = String(row.product_id);
    let product = byId.get(id);
    if (!product) {
      product = {
        id,
        name: String(row.name),
        slug: String(row.slug),
        priceCents: Number(row.price_cents ?? 0),
        currency: String(row.currency ?? "USD"),
        description: String(row.description ?? ""),
        collection: String(row.collection),
        photos: [],
      };
      byId.set(id, product);
    }
    if (row.photo_id) {
      const photo: PublicPhoto = { id: String(row.photo_id), alt: String(row.alt_text ?? "") };
      product.photos.push(photo);
    }
  }
  return [...byId.values()];
};

/** Every published piece, newest first. No session, no unpublished rows. */
export const publishedProducts = async (): Promise<PublicProduct[]> => {
  await ensureProductSchema();
  const rows = await sql()`
    select p.id as product_id, p.name, p.slug, p.price_cents, p.currency,
           p.description, p.collection,
           ph.id as photo_id, ph.alt_text
    from products p
    left join product_photos ph on ph.product_id = p.id
    where p.published = true
    order by p.created_at desc, p.id desc, ph.sort_order asc
  `;
  return groupRows(rows);
};

/** One published piece by slug, or null — an unpublished or unknown slug looks the same. */
export const publishedProduct = async (slug: string): Promise<PublicProduct | null> => {
  if (!slug) return null;
  await ensureProductSchema();
  const rows = await sql()`
    select p.id as product_id, p.name, p.slug, p.price_cents, p.currency,
           p.description, p.collection,
           ph.id as photo_id, ph.alt_text
    from products p
    left join product_photos ph on ph.product_id = p.id
    where p.published = true and p.slug = ${slug}
    order by ph.sort_order asc
  `;
  return groupRows(rows)[0] ?? null;
};

/** How many pieces are published, so the landing page only links once there is one. */
export const publishedProductCount = async (): Promise<number> => {
  await ensureProductSchema();
  const [counted] = await sql()`select count(*)::int as total from products where published = true`;
  return Number(counted?.total ?? 0);
};

/**
 * The stored object behind one photo id. Published pieces only, unless the
 * owner is signed in — which is how the edit form previews its own photos.
 */
export const photoObject = async (
  photoId: string
): Promise<{ key: string } | null> => {
  if (!UUID_SHAPE.test(photoId)) return null;
  await ensureProductSchema();
  const owner = isOwnerConfigured() && isOwnerSignedIn();
  const query = sql();
  const [row] = owner
    ? await query`
        select ph.storage_key from product_photos ph
        where ph.id = ${photoId}::uuid limit 1
      `
    : await query`
        select ph.storage_key from product_photos ph
        join products p on p.id = ph.product_id
        where ph.id = ${photoId}::uuid and p.published = true
        limit 1
      `;
  return row ? { key: String(row.storage_key) } : null;
};
