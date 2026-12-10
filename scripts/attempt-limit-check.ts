/**
 * Proves the owner passphrase attempt limit actually blocks: six wrong
 * passphrases followed by the correct one must not sign anyone in.
 *
 * Run: bun run scripts/attempt-limit-check.ts
 *
 * The passphrase is read from OWNER_PASSCODE and never printed. Rows this
 * script creates in owner_passcode_attempts are removed again at the end.
 */

import { neon } from "@neondatabase/serverless";
import { integrationTarget } from "./integration-target";

const BASE = integrationTarget();
const ACTION = "/api/admin/session";
const WRONG_ATTEMPTS = 6;
const WINDOW = "15 minutes";

const sql = () => {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return neon(url);
};

const clearWindow = async (): Promise<number> => {
  const query = sql();
  const removed = await query`
    delete from owner_passcode_attempts
    where created_at > now() - ${WINDOW}::interval
    returning 1
  `;
  return removed.length;
};

const post = async (passphrase: string): Promise<{ status: number; location: string; cookie: boolean }> => {
  const response = await fetch(`${BASE}${ACTION}`, {
    method: "POST",
    redirect: "manual",
    headers: { "content-type": "application/x-www-form-urlencoded", origin: BASE },
    body: new URLSearchParams({ passphrase }).toString(),
  });
  return {
    status: response.status,
    location: response.headers.get("location") ?? "",
    cookie: (response.headers.get("set-cookie") ?? "").includes("flc_owner_session"),
  };
};

const outcome = (result: { location: string; cookie: boolean }): string => {
  if (result.cookie || !result.location.includes("error=")) return "signed in";
  return result.location.split("error=")[1] ?? "unknown";
};

const main = async (): Promise<void> => {
  const secret = process.env.OWNER_PASSCODE?.trim();
  if (!secret) {
    console.log("SKIP  OWNER_PASSCODE is not set, so the sign-in route refuses every attempt");
    process.exit(1);
  }

  const cleared = await clearWindow();
  console.log(`cleared ${cleared} attempt row(s) already inside the window`);

  const seen: string[] = [];
  for (let attempt = 1; attempt <= WRONG_ATTEMPTS; attempt += 1) {
    const result = await post(`wrong-passphrase-${attempt}-not-the-owner`);
    seen.push(`wrong #${attempt}: ${outcome(result)}`);
  }
  const correct = await post(secret);
  seen.push(`correct #${WRONG_ATTEMPTS + 1}: ${outcome(correct)}`);

  for (const line of seen) console.log(`  ${line}`);

  const blocked = outcome(correct) === "rate" && !correct.cookie;
  const [counted] = await sql()`
    select
      count(*) filter (where ip_hash = 'global:all-attempts')::int as total
    from owner_passcode_attempts
    where created_at > now() - ${WINDOW}::interval
  `;
  console.log(`global attempts recorded in the window: ${Number(counted?.total ?? 0)}`);
  console.log(`${blocked ? "PASS" : "FAIL"}  the correct passphrase after ${WRONG_ATTEMPTS} wrong ones`);

  // The limit must not lock the owner out of her own page: with the window
  // empty, the correct passphrase has to sign in.
  await clearWindow();
  const clean = await post(secret);
  const ownerStillIn = outcome(clean) === "signed in";
  console.log(`  correct on a clean window: ${outcome(clean)}`);
  console.log(`${ownerStillIn ? "PASS" : "FAIL"}  the correct passphrase on a clean window`);

  const after = await clearWindow();
  console.log(`removed ${after} attempt row(s) created by this check`);

  process.exit(blocked && ownerStillIn ? 0 : 1);
};

await main();
