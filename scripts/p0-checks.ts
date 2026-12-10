/**
 * P0 verification for the custom-order form: the checks named in
 * /home/team/shared/security/P0-FORM-GET.md, run against the working site.
 *
 * Run: bun run scripts/p0-checks.ts
 * Every customer value used here is synthetic test data; rows created by this
 * script are removed again at the end. No secret is read or printed.
 */

import { createHash } from "node:crypto";

import { neon } from "@neondatabase/serverless";
import { integrationTarget } from "./integration-target";

const BASE = integrationTarget();
const ACTION = "/api/custom-order";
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

const addressKey = (address: string): string =>
  createHash("sha256").update(address).digest("hex");

/** Test addresses this script uses as the "last hop" of x-forwarded-for. */
const TEST_ADDRESSES = ["10.9.9.9", "10.9.9.10", "10.9.9.11", "10.9.9.12", "10.9.9.13"];
const GLOBAL_RATE_KEY = "global:all-intake";

const clearTestState = async (): Promise<void> => {
  const query = sql();
  await query`delete from custom_order_requests where email like ${`%${TEST_DOMAIN}`}`;
  const keys = [...TEST_ADDRESSES.map(addressKey), GLOBAL_RATE_KEY];
  await query`delete from custom_order_rate_limits where ip_hash = any(${keys}::text[])`;
};

const formBody = (fields: Record<string, string>): string => {
  const body = new URLSearchParams();
  for (const [key, value] of Object.entries(fields)) body.set(key, value);
  return body.toString();
};

const post = async (
  fields: Record<string, string>,
  address = TEST_ADDRESSES[0]
): Promise<Response> =>
  fetch(`${BASE}${ACTION}`, {
    method: "POST",
    redirect: "manual",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "x-forwarded-for": `203.0.113.250, ${address}`,
    },
    body: formBody(fields),
  });

const validFields = (overrides: Record<string, string> = {}): Record<string, string> => ({
  name: "Test Customer",
  email: `p0-check${TEST_DOMAIN}`,
  phone: "6145550100",
  details: "A gold and crystal statement piece for a winter gala.",
  occasion: "Gala",
  neededBy: "2027-02-14",
  ...overrides,
});

const countRows = async (email: string): Promise<number> => {
  const [row] = await sql()`
    select count(*)::int as total from custom_order_requests where email = ${email}
  `;
  return Number(row?.total ?? 0);
};

// ---------------------------------------------------------------- 1. no-JS form
const page = await fetch(`${BASE}/custom-order`, { headers: { "accept-encoding": "identity" } });
const html = await page.text();
const formTag = html.match(/<form[^>]*>/i)?.[0] ?? "";

check("1 GET /custom-order returns the form", page.status === 200 && formTag.length > 0);
check('1 form has method="post"', /\smethod="post"/i.test(formTag), formTag.slice(0, 120));
check(
  "1 form has a non-empty action",
  /\saction="\/api\/custom-order"/i.test(formTag) && !formTag.includes("?")
);
check('1 rendered HTML never says method="get"', !/method="get"/i.test(html));
check(
  "1 no form field name appears in the page URL",
  !new URL(page.url).search || new URL(page.url).search === ""
);

// ---------------------------------------------- 2. empty POST is a refusal page
await clearTestState();
const emptyResponse = await post({});
const emptyBody = await emptyResponse.text();
check("2 empty POST is refused", emptyResponse.status === 400, `status ${emptyResponse.status}`);
check(
  "2 refusal is a page, not a redirect carrying values",
  !emptyResponse.headers.get("location") &&
    /Your request was not sent/i.test(emptyBody) &&
    /text\/html/i.test(emptyResponse.headers.get("content-type") ?? "")
);
check("2 refusal names no URL query", !emptyResponse.headers.get("location")?.includes("?"));
check("2 nothing stored for an empty POST", (await countRows(`p0-check${TEST_DOMAIN}`)) === 0);

// ------------------------------------- 3. filled POST stores and shows success
const goodResponse = await post(validFields({ email: `p0-filled${TEST_DOMAIN}` }));
const goodBody = await goodResponse.text();
const filledRows = await countRows(`p0-filled${TEST_DOMAIN}`);
check("3 filled POST accepted", goodResponse.status === 200, `status ${goodResponse.status}`);
check(
  "3 success page only after the row exists",
  /Request received/i.test(goodBody) && filledRows === 1,
  `rows ${filledRows}`
);
check("3 success response has no redirect and no query", !goodResponse.headers.get("location"));

// ------------------------------------------------------- 4. separate consent
const noConsent = await post(validFields({ email: `p0-noconsent${TEST_DOMAIN}` }));
const [noConsentRow] = await sql()`
  select marketing_consent from custom_order_requests where email = ${`p0-noconsent${TEST_DOMAIN}`}
`;
check("4 request without consent is still created", noConsent.status === 200);
check("4 stored consent flag is false", noConsentRow?.marketing_consent === false);

const withConsent = await post(
  validFields({ email: `p0-consent${TEST_DOMAIN}`, marketingConsent: "on" })
);
const [consentRow] = await sql()`
  select marketing_consent from custom_order_requests where email = ${`p0-consent${TEST_DOMAIN}`}
`;
check(
  "4 ticked consent is stored as true",
  withConsent.status === 200 && consentRow?.marketing_consent === true
);

// ------------------------------------ 5. validation and rate limiting server-side
const badEmail = await post(validFields({ email: "plainaddress" }), TEST_ADDRESSES[1]);
const badEmailBody = await badEmail.text();
check(
  "5 invalid email refused server-side",
  badEmail.status === 400 && /Email/i.test(badEmailBody),
  `status ${badEmail.status}`
);
check("5 invalid email stored nothing", (await countRows("plainaddress")) === 0);

let sixthStatus = 0;
let sixthBody = "";
for (let attempt = 1; attempt <= 6; attempt += 1) {
  const response = await post(
    validFields({ email: `p0-burst-${attempt}${TEST_DOMAIN}` }),
    TEST_ADDRESSES[2]
  );
  if (attempt === 6) {
    sixthStatus = response.status;
    sixthBody = await response.text();
  }
}
check("5 sixth rapid submission refused", sixthStatus === 400 && /Too many requests/i.test(sixthBody));

// ------------------------------------------------- 6. a GET never writes a row
const beforeGet = await countRows(`p0-get${TEST_DOMAIN}`);
const getResponse = await fetch(`${BASE}${ACTION}`, { redirect: "manual" });
const afterGet = await countRows(`p0-get${TEST_DOMAIN}`);
check(
  "6 GET on the action route creates no record",
  beforeGet === afterGet && getResponse.status !== 200,
  `status ${getResponse.status}`
);

// ---------------------------------------------------------------- 7. cleanup
await clearTestState();
check("7 test rows removed again", (await countRows(`p0-filled${TEST_DOMAIN}`)) === 0);

console.log(failures === 0 ? "\nALL P0 CHECKS PASSED" : `\n${failures} P0 CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
