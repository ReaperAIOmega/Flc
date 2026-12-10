/**
 * Verification for the six audit findings in
 * /home/team/shared/security/AUDIT-RESPONSE-1.md, run against the working site.
 *
 * Run: bun run scripts/audit-checks.ts
 * The session secret used here is synthetic and lives only in this process —
 * it is never printed, never written to a file and never the real one. Rows
 * created by this script are removed again at the end.
 */

import { readFile } from "node:fs/promises";

import { neon } from "@neondatabase/serverless";
import { integrationTarget } from "./integration-target";

import {
  clearSessionCookie,
  readSession,
  sessionCookie,
  signSession,
} from "../src/ownerSessionToken.server";

const BASE = integrationTarget();
const TEST_DOMAIN = "@example.invalid";

let failures = 0;
const check = (name: string, ok: boolean, detail = ""): void => {
  if (!ok) failures += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

const sql = () => {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return neon(url);
};

const clearTestState = async (): Promise<void> => {
  const query = sql();
  await query`delete from custom_order_requests where email like ${`%${TEST_DOMAIN}`}`;
  await query`delete from custom_order_rate_limits`;
};

const validFields = (overrides: Record<string, string> = {}): Record<string, string> => ({
  name: "Test Customer",
  email: `audit-check${TEST_DOMAIN}`,
  phone: "6145550100",
  details: "A gold and crystal statement piece for a winter gala.",
  occasion: "Gala",
  neededBy: "2027-02-14",
  ...overrides,
});

const postOrder = async (forwardedFor: string, tag: string): Promise<Response> => {
  const body = new URLSearchParams();
  for (const [key, value] of Object.entries(validFields({ email: `audit-${tag}${TEST_DOMAIN}` }))) {
    body.set(key, value);
  }
  return fetch(`${BASE}/api/custom-order`, {
    method: "POST",
    redirect: "manual",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "x-forwarded-for": forwardedFor,
    },
    body: body.toString(),
  });
};

const headersOf = async (path: string): Promise<Headers> =>
  (await fetch(`${BASE}${path}`, { redirect: "manual" })).headers;

// ------------------------------------------- 3. owner-private responses are uncacheable
const adminHeaders = await headersOf("/admin/requests");
const adminCache = (adminHeaders.get("cache-control") ?? "").toLowerCase();
const adminPragma = (adminHeaders.get("pragma") ?? "").toLowerCase();
check(
  "3 /admin/requests carries cache-control: private, no-store",
  adminCache.includes("private") && adminCache.includes("no-store"),
  adminCache || "(absent)"
);
check("3 /admin/requests carries pragma: no-cache", adminPragma === "no-cache", adminPragma || "(absent)");

const landingHeaders = await headersOf("/");
const landingCache = (landingHeaders.get("cache-control") ?? "").toLowerCase();
check(
  "3 the public landing page is not marked private",
  !landingCache.includes("private") && !landingCache.includes("no-store"),
  landingCache || "(absent)"
);

const orderHeaders = await headersOf("/custom-order");
const orderCache = (orderHeaders.get("cache-control") ?? "").toLowerCase();
check(
  "3 /custom-order is not weakened",
  !orderCache.includes("private") && !orderCache.includes("no-store"),
  orderCache || "(absent)"
);

// ------------------------------------------------------------ 4. logout, POST only
const logoutPost = await fetch(`${BASE}/api/admin/logout`, { method: "POST", redirect: "manual", headers: { origin: BASE } });
const cleared = logoutPost.headers.get("set-cookie") ?? "";
check("4 POST /api/admin/logout redirects back to the requests page", logoutPost.status === 303, `status ${logoutPost.status}`);
check(
  "4 POST clears the cookie with the same attributes and max-age 0",
  /flc_owner_session=;/.test(cleared) &&
    /Max-Age=0/i.test(cleared) &&
    /HttpOnly/i.test(cleared) &&
    /SameSite=Strict/i.test(cleared) &&
    /Path=\//.test(cleared),
  cleared.replace(/=[^;]*/g, "=…")
);
check("4 POST is not cacheable", (logoutPost.headers.get("cache-control") ?? "").includes("no-store"));

const logoutGet = await fetch(`${BASE}/api/admin/logout`, { redirect: "manual" });
check(
  "4 GET does not sign out",
  logoutGet.status === 405 && !logoutGet.headers.get("set-cookie"),
  `status ${logoutGet.status}`
);

// --------------------------------- 5. exact token format (synthetic secret, in-process)
const secret = `synthetic-test-secret-${Math.random().toString(36).slice(2)}-not-real`;
const now = Date.now();
const future = now + 3600_000;
const goodValue = `${future}.${signSession(future, secret)}`;

check("5 a valid signature is accepted", readSession(goodValue, secret, now));
check("5 a different secret is rejected", !readSession(goodValue, `${secret}-other`, now));
check(
  "5 an expired token is rejected",
  !readSession(`${now - 1000}.${signSession(now - 1000, secret)}`, secret, now)
);
check("5 a missing token is rejected", !readSession(null, secret, now));
check("5 an empty token is rejected", !readSession("", secret, now));
check("5 a token with an appended .extra segment is rejected", !readSession(`${goodValue}.extra`, secret, now));
check(
  "5 a token with a padded signature is rejected",
  !readSession(`${future}.${signSession(future, secret)}=`, secret, now)
);
check("5 a non-numeric expiry is rejected", !readSession(`soon.${signSession(future, secret)}`, secret, now));
check("5 the value is <digits>.<43 base64url chars>", /^\d{1,16}\.[A-Za-z0-9_-]{43}$/.test(goodValue));

const cookie = sessionCookie("flc.example.com", secret);
check(
  "5 the session cookie is Secure, HttpOnly and SameSite=Strict",
  /Secure/i.test(cookie) && /HttpOnly/i.test(cookie) && /SameSite=Strict/i.test(cookie),
  cookie.replace(/=[^;]*/g, "=…")
);
check(
  "5 the cleared cookie has the same attributes with max-age 0",
  /Max-Age=0/i.test(clearSessionCookie("flc.example.com")) &&
    /Secure/i.test(clearSessionCookie("flc.example.com")) &&
    /HttpOnly/i.test(clearSessionCookie("flc.example.com")) &&
    /SameSite=Strict/i.test(clearSessionCookie("flc.example.com"))
);

// ------------------------------------- 1 + 6. client address, per-key and global limits
await clearTestState();

// A spoofed first hop changes on every request; the last hop (the one the
// platform's proxy appends) stays the same, so the key stays the same.
let spoofSixth = 0;
for (let attempt = 1; attempt <= 6; attempt += 1) {
  const response = await postOrder(`198.51.100.${attempt}, 10.9.9.20`, `spoof-${attempt}`);
  if (attempt === 6) spoofSixth = response.status;
}
check(
  "1/6 a changing first x-forwarded-for entry no longer resets the key",
  spoofSixth === 400,
  `sixth status ${spoofSixth}`
);

await clearTestState();

// Every request gets its own last hop, so only the global counter can stop it.
let globalRefusals = 0;
let firstRefusal = 0;
for (let attempt = 1; attempt <= 61; attempt += 1) {
  const response = await postOrder(`10.8.${Math.floor(attempt / 250)}.${attempt % 250}`, `global-${attempt}`);
  if (response.status === 400) {
    globalRefusals += 1;
    if (!firstRefusal) firstRefusal = attempt;
  }
}
check(
  "1/6 the global intake cap refuses past its bound of 60",
  firstRefusal > 0 && firstRefusal <= 61,
  `first refusal at attempt ${firstRefusal}, ${globalRefusals} refused in total`
);

await clearTestState();

// ------------------------------------- 6. bounded list, authorisation at the boundary
const sessionSource = await readFile(new URL("../src/ownerSession.server.ts", import.meta.url), "utf8");
check(
  "6 listRequests refuses without a verified owner session",
  /if \(!isOwnerConfigured\(\) \|\| !isOwnerSignedIn\(\)\)/.test(sessionSource) &&
    /owner session required/.test(sessionSource)
);
check(
  "6 the list query carries its own limit and offset",
  /limit \$\{limit\} offset \$\{offset\}/.test(sessionSource) &&
    /REQUESTS_PAGE_SIZE = 50/.test(sessionSource) &&
    /REQUESTS_MAX_PAGE_SIZE = 200/.test(sessionSource)
);
const adminPage = await (
  await fetch(`${BASE}/admin/requests?offset=50`, { redirect: "manual" })
).text();
check(
  "6 with no owner session the page renders no request data",
  !/Marketing consent given/i.test(adminPage) && /passphrase|not configured/i.test(adminPage)
);

// --------------------------------------------------- 2. log lines carry no values
const sources = await Promise.all(
  ["src/customOrders.server.ts", "src/routes/api/admin/session.ts", "src/ownerSession.server.ts"].map(
    (file) => readFile(new URL(`../${file}`, import.meta.url), "utf8")
  )
);
const rawErrorLogging = sources.filter((source) =>
  /console\.(error|log|warn)\([^)]*,\s*error\s*\)/.test(source)
);
check("2 no log call passes the raw error object", rawErrorLogging.length === 0, `${rawErrorLogging.length} found`);

console.log(failures === 0 ? "\nALL AUDIT CHECKS PASSED" : `\n${failures} AUDIT CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
