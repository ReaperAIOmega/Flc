import { createHash, createHmac, timingSafeEqual } from "node:crypto";

import { getRequest } from "@tanstack/react-start/server";

import type { OwnerRequest, OwnerView } from "~/adminRequests";
import { ensureSchema } from "~/customOrders.server";
import { sql } from "~/db";

/**
 * Server-only side of the owner's requests page: the passphrase gate, the
 * signed session cookie, the attempt counter and the read-only list.
 *
 * The passphrase lives in the `OWNER_PASSCODE` secret and never reaches the
 * browser. When that secret is unset every function here refuses, so the page
 * fails closed instead of opening up.
 */

const COOKIE_NAME = "flc_owner_session";
const SESSION_HOURS = 12;

/** How many passphrase attempts one address may make per window. */
const ATTEMPT_MAX = 5;
const ATTEMPT_WINDOW_MINUTES = 15;

const passcode = (): string | undefined => {
  const value = process.env.OWNER_PASSCODE?.trim();
  return value ? value : undefined;
};

/** True when the owner's passphrase secret exists. Without it the page stays shut. */
export const isOwnerConfigured = (): boolean => passcode() !== undefined;

/** The key the session cookie is signed with: derived from the secret, never stored. */
const keyFor = (secret: string): Buffer =>
  createHash("sha256").update(`flc-owner-session:${secret}`).digest();

export const signSession = (expiresAt: number, secret: string): string =>
  createHmac("sha256", keyFor(secret)).update(String(expiresAt)).digest("hex");

/** True only for a cookie this server signed, that has not expired. */
export const readSession = (value: string | null, secret: string, now = Date.now()): boolean => {
  if (!value) return false;
  const [expiresRaw, signature] = value.split(".");
  const expiresAt = Number(expiresRaw);
  if (!signature || !Number.isFinite(expiresAt) || expiresAt <= now) return false;
  const given = Buffer.from(signature, "hex");
  const expected = Buffer.from(signSession(expiresAt, secret), "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
};

/** One cookie value out of a Cookie header, or null. */
export const cookieValue = (header: string | null, name = COOKIE_NAME): string | null => {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return null;
};

/** The httpOnly, signed session cookie. `Secure` is dropped on plain-http localhost only. */
export const sessionCookie = (host: string, secret: string): string => {
  const expiresAt = Date.now() + SESSION_HOURS * 3600_000;
  const parts = [
    `${COOKIE_NAME}=${expiresAt}.${signSession(expiresAt, secret)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${SESSION_HOURS * 3600}`,
  ];
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host)) parts.push("Secure");
  return parts.join("; ");
};

/** The cookie to set on this request, or null when the secret is unset. */
export const sessionCookieFor = (request: Request): string | null => {
  const secret = passcode();
  return secret ? sessionCookie(new URL(request.url).host, secret) : null;
};

/** True when the browser sent a valid owner session. */
export const isOwnerSignedIn = (): boolean => {
  const secret = passcode();
  return secret ? readSession(cookieValue(getRequest().headers.get("cookie")), secret) : false;
};

/** Compares the typed passphrase with the secret in constant time. */
export const passphraseMatches = (candidate: string): boolean => {
  const secret = passcode();
  if (!secret || !candidate) return false;
  const given = createHash("sha256").update(candidate).digest();
  const expected = createHash("sha256").update(secret).digest();
  return timingSafeEqual(given, expected);
};

/** The visitor's address, hashed: attempts are counted without storing the raw IP. */
export const ipHash = (request: Request): string => {
  const forwarded = request.headers.get("x-forwarded-for") ?? "";
  const ip =
    forwarded.split(",")[0]?.trim() ||
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-real-ip") ||
    "unknown";
  return createHash("sha256").update(ip).digest("hex");
};

let adminSchemaReady: Promise<void> | undefined;

/** Creates the attempt-counting table, once per server process. */
export const ensureAdminSchema = (): Promise<void> => {
  adminSchemaReady ??= (async () => {
    await ensureSchema();
    const query = sql();
    await query`
      create table if not exists owner_passcode_attempts (
        ip_hash text not null,
        created_at timestamptz not null default now()
      )
    `;
    await query`
      create index if not exists owner_passcode_attempts_ip_time
        on owner_passcode_attempts (ip_hash, created_at)
    `;
  })().catch((error) => {
    adminSchemaReady = undefined;
    throw error;
  });
  return adminSchemaReady;
};

/** Records one attempt from this address and says whether it is over the limit. */
export const overAttemptLimit = async (hashedIp: string): Promise<boolean> => {
  await ensureAdminSchema();
  const query = sql();
  await query`insert into owner_passcode_attempts (ip_hash) values (${hashedIp})`;
  const [recent] = await query`
    select count(*)::int as attempts
    from owner_passcode_attempts
    where ip_hash = ${hashedIp}
      and created_at > now() - ${`${ATTEMPT_WINDOW_MINUTES} minutes`}::interval
  `;
  // The counter table only needs the current window.
  await query`delete from owner_passcode_attempts where created_at < now() - interval '1 day'`;
  return Number(recent?.attempts ?? 0) > ATTEMPT_MAX;
};

/**
 * Every submitted request, newest first. Dates are formatted in Postgres so the
 * page renders the same string on the server and in the browser.
 */
export const listRequests = async (): Promise<OwnerRequest[]> => {
  await ensureAdminSchema();
  const rows = await sql()`
    select
      id,
      name,
      email,
      phone,
      occasion,
      to_char(needed_by, 'Mon DD, YYYY') as needed_by,
      details,
      marketing_consent,
      case
        when marketing_consent_at is null then null
        else to_char(marketing_consent_at at time zone 'America/New_York', 'Mon DD, YYYY')
      end as consent_at,
      to_char(created_at at time zone 'America/New_York', 'Mon DD, YYYY "at" HH12:MI AM') as received
    from custom_order_requests
    order by created_at desc
  `;

  return rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    phone: row.phone ? String(row.phone) : null,
    occasion: String(row.occasion),
    neededBy: String(row.needed_by),
    details: String(row.details),
    marketingConsent: row.marketing_consent === true,
    marketingConsentAt: row.consent_at ? String(row.consent_at) : null,
    received: String(row.received),
  }));
};

/** What the page shows: shut, ask for the passphrase, or the list. */
export const ownerViewData = async (): Promise<OwnerView> => {
  if (!isOwnerConfigured()) return { state: "not-configured" };
  if (!isOwnerSignedIn()) return { state: "signed-out" };
  return { state: "signed-in", requests: await listRequests() };
};
