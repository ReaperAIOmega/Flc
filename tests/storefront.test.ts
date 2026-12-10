import { afterAll, beforeAll, expect, test } from "bun:test";
import { createHmac, randomBytes } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { neonConfig } from "@neondatabase/serverless";
import ledger from "../catalog/reconciliation.json";
import { filterProducts } from "../src/catalog";
import { parseLines, quoteCart } from "../src/cart";
import { ensureSchema } from "../src/customOrders.server";
import { ensureProductSchema } from "../src/products.server";

const db = new PGlite();
const appOrigin = "https://flc-test.example.invalid";
const base = "FLC-ORN-0001";
const sku = base + "-GOLD";
const uuid = () => crypto.randomUUID();
const asset = uuid();
const piece = uuid();
const other = uuid();
const order = uuid();
const stripeSession = "cs_test_fixture";
const passcode = randomBytes(24).toString("hex");
const sandboxKey = ["rk", "test", randomBytes(24).toString("hex")].join("_");
const signingKey = ["whsec", randomBytes(24).toString("hex")].join("_");
let handler: { fetch(req: Request): Response | Promise<Response> };
let cookie: string;
let providerCalls = 0;
const oldFetch = globalThis.fetch;
const originalNeonFetch = neonConfig.fetchFunction;

type NeonQuery = { query: string; params: (string | null)[] };
const wireValue = (value: unknown, oid: number): string | null => {
  if (value == null) return null;
  if (oid === 114 || oid === 3802) return JSON.stringify(value);
  if (typeof value === "boolean") return value ? "t" : "f";
  return String(value);
};

async function wire(connection: Pick<PGlite, "query">, q: NeonQuery) {
  const result = await connection.query<unknown[]>(q.query, q.params, { rowMode: "array" });
  return {
    fields: result.fields.map((field) => ({ ...field, dataTypeID: field.dataTypeID })),
    rows: result.rows.map((row) => row.map((value, i) => wireValue(value, result.fields[i].dataTypeID))),
    rowCount: result.affectedRows ?? result.rows.length,
  };
}

beforeAll(async () => {
  process.env.DATABASE_URL = "postgres://fixture:fixture@db.example.invalid/fixture";
  process.env.OWNER_PASSCODE = passcode;
  process.env.FLC_SANDBOX_CHECKOUT = "enabled";
  process.env.FLC_SANDBOX_ORIGIN = appOrigin;
  process.env.STRIPE_SANDBOX_KEY = sandboxKey;
  process.env.STRIPE_SANDBOX_WEBHOOK_SECRET = signingKey;
  neonConfig.fetchFunction = async (_target: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    try {
      if (body.queries) {
        return Response.json({
          results: await db.transaction(async (tx) => {
            const results = [];
            for (const query of body.queries) results.push(await wire(tx, query));
            return results;
          }),
        });
      }
      return Response.json(await wire(db, body));
    } catch (error) {
      return Response.json({ message: String(error), code: (error as { code?: string }).code }, { status: 400 });
    }
  };
  globalThis.fetch = Object.assign(async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
    const url = new URL(String(input));
    if (url.origin !== "https://api.stripe.com" || url.pathname !== "/v1/checkout/sessions") {
      throw new Error("Unexpected external request in isolated verification");
    }
    providerCalls++;
    const fields = new URLSearchParams(String(init?.body));
    expect(fields.get("line_items[0][price_data][unit_amount]")).toBe("2500");
    expect(fields.get("line_items[0][quantity]")).toBe("2");
    expect(fields.get("client_reference_id")).toBe(order);
    expect(new Headers(init?.headers).get("idempotency-key")).toBe(`flc-test-${order}`);
    return Response.json({
      id: stripeSession, livemode: false, client_reference_id: order, amount_total: 5000,
      currency: "usd", status: "open", url: "https://checkout.stripe.com/c/pay/cs_test_fixture",
    });
  }, { preconnect: oldFetch.preconnect });
  await ensureSchema();
  await ensureProductSchema();
  await db.exec(await Bun.file("migrations/001_storefront.sql").text());
  await db.query(
    "insert into products (id, name, slug, collection, published) values ($1,'Fixture ornament','fixture','Heritage',true), ($2,'Second fixture','second','Heritage',true)",
    [piece, other],
  );
  await db.query("insert into product_photos (id, product_id, storage_key) values ($1, $2, 'fixture.jpeg')", [asset, piece]);
  handler = (await import(new URL("../dist/server/server.js", import.meta.url).href)).default;
}, 30_000);

afterAll(async () => {
  globalThis.fetch = oldFetch;
  neonConfig.fetchFunction = originalNeonFetch;
  // The engine is in-memory. Closing it removes all fixture rows and counters.
  await db.close();
});

async function request(path: string, method = "GET", options: { body?: BodyInit; owner?: boolean; headers?: Record<string, string> } = {}) {
  return await handler.fetch(new Request(appOrigin + path, {
    method, body: options.body,
    headers: { ...(method !== "GET" && { origin: appOrigin }), ...options.headers, ...(options.owner && { cookie }) },
  }));
}

async function save(intent: string, id: string, fields: Record<string, string>) {
  return request("/api/admin/operations", "POST", {
    owner: true, body: new URLSearchParams({ intent, id, ...fields }),
  });
}

test("reconciles all 34 expected references without fabricating available files", () => {
  const expected = Array.from({ length: 34 }, (_, i) => `IMG_${String(i + 69).padStart(4, "0")}.jpeg`);
  expect(Object.keys(ledger.references)).toEqual(expected);
  expect(Object.values(ledger.references).every((entry) => entry.state === "missing")).toBe(true);
  for (const assets of [ledger.standardAssets, ledger.luxuryRecreations, ledger.packagingAssets]) expect(assets).toHaveLength(0);
});

test("validates search, quantity bounds, duplicate IDs, currency and server stock", () => {
  const p = { name: "Snowflake", description: "Crystal finish", category: "ornaments", collection: "Heritage" };
  expect(filterProducts([p], "Crystal Snowflake", "ornaments", "Heritage")).toEqual([p]);
  expect(filterProducts([p], "snowflake", "clocks", "")).toEqual([]);
  expect(parseLines([{ sku, quantity: 100 }])).toBeNull();
  expect(parseLines([{ sku, quantity: 1 }, { sku, quantity: 1 }])).toBeNull();
  const offer = { sku, quantity: 1, available: 2, priceCents: 2500, name: "Fixture", currency: "USD", label: "Gold" };
  expect(quoteCart([{ sku, quantity: 2 }], [offer])?.total).toBe(5000);
  expect(quoteCart([{ sku, quantity: 3 }], [offer])).toBeNull();
  expect(quoteCart([{ sku, quantity: 1 }, { sku: sku + "B", quantity: 1 }],
    [offer, { ...offer, sku: sku + "B", currency: "EUR" }])).toBeNull();
});

test("built app enforces owner authorization, approval and SKU gates; sandbox checkout follows signed events", async () => {
  const guest = await request("/admin/operations");
  expect(guest.status).toBe(200);
  expect(guest.headers.get("cache-control")).toContain("no-store");
  expect(await guest.text()).toContain("Owner passphrase");
  expect((await request("/api/admin/operations?export=catalog")).status).toBe(403);
  expect((await request("/api/admin/operations", "POST")).status).toBe(403);
  expect((await request("/api/checkout/session", "POST")).status).toBe(403);
  expect((await request("/api/admin/logout")).status).toBe(405);
  expect((await request("/connect")).headers.get("location")).toBe("/");
  expect((await request("/api/admin/session", "POST", {
    headers: { origin: "https://hostile.example" }, body: new URLSearchParams({ passphrase: "synthetic" }),
  })).status).toBe(403);
  expect((await request("/collections/fixture")).status).toBe(404);
  expect((await request("/api/product-photo/" + asset)).status).toBe(404);

  const signIn = await request("/api/admin/session", "POST", { body: new URLSearchParams({ passphrase: passcode, next: "/admin/operations" }) });
  expect(signIn.status).toBe(303);
  const sessionCookie = signIn.headers.get("set-cookie")!;
  expect(sessionCookie).toContain("HttpOnly");
  expect(sessionCookie).toContain("Secure");
  expect(sessionCookie).toContain("SameSite=Strict");
  cookie = sessionCookie.split(";")[0];
  expect((await request("/api/admin/logout", "POST", { owner: true, headers: { origin: "https://hostile.example" } })).status).toBe(403);
  expect((await request("/api/admin/products", "POST", { owner: true, headers: { origin: "https://hostile.example" } })).status).toBe(403);
  expect((await request("/api/admin/operations", "POST", { owner: true, headers: { origin: "https://hostile.example" } })).status).toBe(403);
  expect((await request("/api/admin/products", "POST", { owner: true, headers: { "content-length": "999999999" }, body: new URLSearchParams({}) })).status).toBe(413);
  expect((await request("/api/admin/operations", "POST", { owner: true,
    headers: { "sec-fetch-site": "same-site" },
  })).status).toBe(403);

  expect((await request("/api/custom-order")).status).toBe(405);
  const intake = await request("/api/custom-order", "POST", { body: new URLSearchParams({
    name: "Isolated Fixture", email: "flc@example.invalid", details: "A custom ornament for the fixture",
    occasion: "Other", neededBy: new Date(Date.now() + 86400_000 * 30).toISOString().slice(0, 10),
  }) });
  expect(await intake.text()).toContain("Request received");
  const { id: inquiry } = (await db.query<{ id: string }>("select id from custom_order_requests")).rows[0];
  expect((await save("request", inquiry, { status: "quoted" })).headers.get("location")).toContain("saved=1");
  const inquiryCsv = await request("/api/admin/operations?export=requests", "GET", { owner: true });
  expect(await inquiryCsv.text()).toContain('"quoted"');
  const pageCsv = await request("/api/admin/operations?export=requests-page", "GET", { owner: true });
  expect(pageCsv.headers.get("cache-control")).toContain("no-store");
  expect(await pageCsv.text()).toContain('"marketingConsent"');
  expect((await request("/api/admin/operations?export=leads&offset=-1", "GET", { owner: true })).status).toBe(400);

  const catalog = { category: "ornaments", qc: "passed", geometry: "Fixture geometry", dimensions: "5 cm", approved: "on" };
  expect((await save("catalog", piece, catalog)).headers.get("location")).toContain("saved=1");
  expect((await save("catalog", other, catalog)).headers.get("location")).toContain("saved=1");
  const tmp = "FLC-TMP-ORN-0001";
  expect((await save("base", piece, { sku: tmp })).headers.get("location")).toContain("saved=1");
  const variant = { suffix: "GOLD", label: "Gold", price: "2500", cost: "1000", stock: "5", barcode: "1234567" };
  expect((await save("variant", piece, { ...variant, eventStock: "6" })).headers.get("location")).toContain("error=1");
  expect((await save("variant", piece, { ...variant, eventStock: "3" })).headers.get("location")).toContain("saved=1");
  expect((await save("photo", piece, { photoId: asset, kind: "luxury-recreation", provenance: "Fixture", approved: "on" })).headers.get("location")).toContain("error=1");
  expect((await save("photo", piece, { photoId: asset, kind: "luxury-recreation", provenance: "Fixture", alt: "Fixture alt", approved: "on" })).headers.get("location")).toContain("saved=1");
  expect((await request("/collections/fixture")).status).toBe(404);
  expect((await save("base", piece, { prior: tmp, sku: base })).headers.get("location")).toContain("saved=1");
  expect((await save("base", other, { sku: base })).headers.get("location")).toContain("error=1");
  const published = await request("/collections/fixture");
  expect(published.status).toBe(200);
  expect(await published.text()).toContain("Digital recreation");
  await expect(db.query("update products set currency = 'EUR' where id = $1", [piece])).rejects.toThrow();
  const dashboard = await request(`/admin/operations?product=${piece}`, "GET", { owner: true });
  expect(await dashboard.text()).toContain("Fixture geometry");
  const csv = await request("/api/admin/operations?export=catalog", "GET", { owner: true });
  expect(csv.headers.get("content-type")).toContain("text/csv");
  expect(await csv.text()).toContain('"2500","1000","1500","5","3","2"');

  const headers = { origin: appOrigin, "content-type": "application/json" };
  const checkout = (quantity: number) => request("/api/checkout/session", "POST", {
    owner: true, headers, body: JSON.stringify({ id: order, lines: [{ sku, quantity, priceCents: 1 }] }),
  });
  expect((await checkout(3)).status).toBe(409);
  process.env.STRIPE_SANDBOX_KEY = sandboxKey.replace("_test_", "_live_");
  expect((await checkout(2)).status).toBe(503);
  process.env.STRIPE_SANDBOX_KEY = sandboxKey;
  expect((await checkout(2)).status).toBe(200);
  expect(providerCalls).toBe(1);

  function deliver(type: string, paymentStatus: string, signed = true, amount = 5000) {
    const body = JSON.stringify({ type, livemode: false, data: { object: {
      id: stripeSession, livemode: false, client_reference_id: order, amount_total: amount, currency: "usd",
      payment_status: paymentStatus,
    } } });
    const time = Math.floor(Date.now() / 1000);
    const signature = createHmac("sha256", signingKey).update(`${time}.${body}`).digest("hex");
    return request("/api/checkout/webhook", "POST", {
      body, headers: { "stripe-signature": `t=${time},v1=${signed ? signature : "invalid"}` },
    });
  }

  const status = async () => (await db.query<{ status: string }>("select status from flc_test_orders where id = $1", [order])).rows[0].status;
  expect((await deliver("checkout.session.completed", "paid", false)).status).toBe(400);
  expect(await status()).toBe("open");
  expect((await deliver("checkout.session.completed", "paid", true, 1)).status).toBe(200);
  expect(await status()).toBe("open");
  expect((await deliver("checkout.session.completed", "unpaid")).status).toBe(200);
  expect(await status()).toBe("pending");
  expect((await deliver("checkout.session.async_payment_succeeded", "paid")).status).toBe(200);
  expect((await deliver("checkout.session.async_payment_succeeded", "paid")).status).toBe(200);
  expect((await deliver("checkout.session.expired", "unpaid")).status).toBe(200);
  expect(await status()).toBe("paid");
  expect((await db.query<{ stock: number }>("select stock from flc_skus where sku = $1", [sku])).rows[0].stock).toBe(5);
}, 60_000);
