import { test } from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { toCsv } from "../src/csv.ts";
import { FormRequestError, readBoundedForm, requireSameOrigin } from "../src/requestSecurity.server.ts";
import { staticAssetPath } from "../src/staticPath.ts";
import { readSession, sessionCookie, signSession, clearSessionCookie } from "../src/ownerSessionToken.server.ts";

const request = (headers: Record<string, string> = {}) =>
  new Request("https://flc.example/api/admin/products", { method: "POST", headers });
const isStatus = (status: number) => (error: unknown) =>
  error instanceof FormRequestError && error.status === status;

test("CSV quotes separators, escapes quotes, retains consent and neutralizes formulas", () => {
  const csv = toCsv(["name", "consent"], [
    { name: 'Nicole, "FLC"', consent: false },
    { name: '=HYPERLINK("https://evil.example")', consent: true },
    { name: "  +1", consent: null },
    { name: "\tcommand", consent: false },
  ]);
  assert.ok(csv.startsWith('\uFEFF"name","consent"\r\n'));
  assert.ok(csv.includes('"Nicole, ""FLC""","false"'));
  assert.ok(csv.includes('"\'=HYPERLINK('));
  assert.ok(csv.includes('"\'  +1",""'));
  assert.ok(csv.includes('"\'\tcommand","false"'));
});

test("admin accepts its origin and exact configured proxy origin", () => {
  requireSameOrigin(request({ origin: "https://flc.example" }), "https://flc.example");
  requireSameOrigin(request({ referer: "https://flc.example/admin/products" }), "https://flc.example");
  requireSameOrigin(request({ "sec-fetch-site": "same-origin" }), "https://flc.example");
  requireSameOrigin(request({ origin: "https://shop.example" }), "https://shop.example");
});

test("admin rejects hostile origins, sibling subdomains, null origins and absent provenance", () => {
  for (const origin of ["https://attacker.example", "https://other.flc.example", "null", "https://flc.example.evil.test"]) {
    assert.throws(() => requireSameOrigin(request({ origin }), "https://flc.example"), isStatus(403));
  }
  assert.throws(() => requireSameOrigin(request(), "https://flc.example"), isStatus(403));
  assert.throws(() => requireSameOrigin(request({ "sec-fetch-site": "cross-site", origin: "https://flc.example" }), "https://flc.example"), isStatus(403));
  assert.throws(() => requireSameOrigin(request({ origin: "https://evil.test", "x-forwarded-host": "evil.test" }), "https://flc.example"), isStatus(403));
});

test("bounded form accepts native URL-encoded and multipart forms", async () => {
  const encoded = new Request("https://flc.example", { method: "POST", body: new URLSearchParams({ name: "Porscha Nicole" }) });
  assert.equal((await readBoundedForm(encoded)).get("name"), "Porscha Nicole");
  const body = new FormData();
  body.set("photo", new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" }), "photo.png");
  const form = await readBoundedForm(new Request("https://flc.example", { method: "POST", body }));
  assert.equal((form.get("photo") as File).size, 3);
});

test("oversize declared content is rejected before any body read", async () => {
  const req = new Request("https://flc.example", { method: "POST", headers: { "content-length": "9999" }, body: "a=1" });
  await assert.rejects(readBoundedForm(req, 10), isStatus(413));
  assert.equal(req.bodyUsed, false);
});

test("stream ceiling cannot be bypassed by omitted or false Content-Length", async () => {
  for (const length of [undefined, "1"]) {
    let cancelled = false;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) { controller.enqueue(new Uint8Array(8)); },
      cancel() { cancelled = true; },
    });
    const req = new Request("https://flc.example", {
      method: "POST", body: stream,
      headers: { "content-type": "application/x-www-form-urlencoded", ...(length ? { "content-length": length } : {}) },
      duplex: "half",
    } as RequestInit);
    await assert.rejects(readBoundedForm(req, 10), isStatus(413));
    assert.equal(cancelled, true);
  }
});

test("non-form payloads and invalid length headers are rejected", async () => {
  await assert.rejects(readBoundedForm(new Request("https://flc.example", { method: "POST", body: "{}", headers: { "content-type": "application/json" } })), isStatus(415));
  await assert.rejects(readBoundedForm(new Request("https://flc.example", { method: "POST", body: "a=1", headers: { "content-length": "invalid" } })), isStatus(413));
});

test("static asset paths never escape the public build or serve dotfiles", () => {
  const root = resolve("dist/client");
  assert.equal(staticAssetPath(root, "/assets/main.js"), resolve(root, "assets/main.js"));
  for (const path of ["/%2e%2e/server/server.js", "/..%2fserver/server.js", "/%2eenv", "/.git/config", "/%5c..%5c.env", "/C:/secret", "/bad%00.png", "/%zz"]) {
    assert.equal(staticAssetPath(root, path), null, path);
  }
});

test("owner session rejects expiry, mutation, suffixes and secret rotation", () => {
  const secret = "synthetic-test-only";
  const now = Date.now();
  const expiry = now + 1000;
  const token = `${expiry}.${signSession(expiry, secret)}`;
  assert.equal(readSession(token, secret, now), true);
  for (const value of [null, "", token + ".suffix", token + "=", `${expiry}.bad`]) {
    assert.equal(readSession(value, secret, now), false);
  }
  assert.equal(readSession(token, secret, expiry), false);
  assert.equal(readSession(token, secret + "-rotated", now), false);
  for (const cookie of [sessionCookie("flc.example", secret), clearSessionCookie("flc.example")]) {
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Strict/);
    assert.match(cookie, /Secure/);
  }
});
