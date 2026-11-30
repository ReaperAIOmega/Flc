import { createHash, timingSafeEqual } from "node:crypto";

import { getRequest, setResponseHeader } from "@tanstack/react-start/server";

import type { OwnerRequest, OwnerView } from "~/adminRequests";
import { clientAddressKey, ensureSchema, safeError } from "~/customOrders.server";
import { sql } from "~/db";
import {
  cookieValue,
  readSession,
  SESSION_COOKIE_NAME,
  sessionCookie,
  signSession,
} from "~/ownerSessionToken.server";

/**
 * Server-only side of the owner's requests page: the passphrase gate, the
 * signed session cookie, the attempt counter and the read-only list.
 *
 * The passphrase lives in the `OWNER_PASSCODE` secret and never reaches the
 * browser. When that secret is unset every function here refuses, so the page
 * fails closed instead of opening up.
 */

export { cookieValue, readSession, SESSION_COOKIE_NAME, sessionCookie, signSession };

/** How many passphrase attempts one address may make per window. Secondary bound. */
const ATTEMPT_MAX = 5;
const ATTEMPT_WINDOW_MINUTES = 15;
/**
 * The primary bound: total attempts per window across every address. A client
 * that rotates its address gets a fresh per-address bucket each time, so this
 * counter — which never resets on an address change — is what actually limits
 * guessing. It is set at the per-address ceiling so no address, and no sequence
 * of addresses, can buy more than `GLOBAL_ATTEMPT_MAX` attempts per window.
 */
const GLOBAL_ATTEMPT_MAX = 5;
const GLOBAL_ATTEMPT_KEY = "global:all-attempts";

/** The page size the owner sees, and the hard ceiling the data function enforces. */
export const REQUESTS_PAGE_SIZE = 50;
export const REQUESTS_MAX_PAGE_SIZE = 200;

const passcode = (): string | undefined => {
  const value = process.env.OWNER_PASSCODE?.trim();
  return value ? value : undefined;
};

/** True when the owner's passphrase secret exists. Without it the page stays shut. */
export const isOwnerConfigured = (): boolean => passcode() !== undefined;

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

/**
 * The visitor's address, hashed: attempts are counted without storing the raw
 * IP. Shared with the intake form, so both use the address the platform's own
 * proxy saw rather than whatever the client put in the header.
 */
export const ipHash = (request: Request): string => clientAddressKey(request.headers);

/** Owner-private responses are never cached anywhere, by anything. */
export const markOwnerPrivate = (): void => {
  setResponseHeader("cache-control", "private, no-store");
  setResponseHeader("pragma", "no-cache");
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
  await query`
    insert into owner_passcode_attempts (ip_hash)
    values (${hashedIp}), (${GLOBAL_ATTEMPT_KEY})
  `;
  const [recent] = await query`
    select
      count(*) filter (where ip_hash = ${hashedIp})::int as attempts,
      count(*) filter (where ip_hash = ${GLOBAL_ATTEMPT_KEY})::int as total_attempts
    from owner_passcode_attempts
    where ip_hash in (${hashedIp}, ${GLOBAL_ATTEMPT_KEY})
      and created_at > now() - ${`${ATTEMPT_WINDOW_MINUTES} minutes`}::interval
  `;
  // The counter table only needs the current window.
  await query`delete from owner_passcode_attempts where created_at < now() - interval '1 day'`;

  // Global first: it is the bound an address change cannot escape. The
  // per-address count stays as a secondary check.
  return (
    Number(recent?.total_attempts ?? 0) > GLOBAL_ATTEMPT_MAX ||
    Number(recent?.attempts ?? 0) > ATTEMPT_MAX
  );
};

/**
 * One page of submitted requests, newest first, with the total. The session is
 * checked here, at the query boundary, so no caller can reach rows without a
 * verified owner session — the route check is not the only gate.
 */
export const listRequests = async (
  options: { limit?: number; offset?: number } = {}
): Promise<{ requests: OwnerRequest[]; total: number; limit: number; offset: number }> => {
  if (!isOwnerConfigured() || !isOwnerSignedIn()) {
    throw new Error("owner session required");
  }

  const requested = Number.isFinite(options.limit) ? Math.floor(Number(options.limit)) : NaN;
  const limit = Math.min(
    REQUESTS_MAX_PAGE_SIZE,
    Math.max(1, Number.isNaN(requested) ? REQUESTS_PAGE_SIZE : requested)
  );
  const requestedOffset = Number.isFinite(options.offset) ? Math.floor(Number(options.offset)) : 0;
  const offset = Math.max(0, Number.isNaN(requestedOffset) ? 0 : requestedOffset);

  await ensureAdminSchema();
  const query = sql();
  const rows = await query`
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
    order by created_at desc, id desc
    limit ${limit} offset ${offset}
  `;
  const [counted] = await query`
    select count(*)::int as total from custom_order_requests
  `;

  return {
    requests: rows.map((row) => ({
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
    })),
    total: Number(counted?.total ?? 0),
    limit,
    offset,
  };
};

/** What the page shows: shut, ask for the passphrase, or one page of the list. */
export const ownerViewData = async (offset = 0): Promise<OwnerView> => {
  // Every answer from this page is owner-private, including "not configured".
  markOwnerPrivate();

  if (!isOwnerConfigured()) return { state: "not-configured" };
  if (!isOwnerSignedIn()) return { state: "signed-out" };

  try {
    const page = await listRequests({ offset });
    return {
      state: "signed-in",
      requests: page.requests,
      total: page.total,
      pageSize: page.limit,
      offset: page.offset,
      hasNewer: page.offset > 0,
      hasOlder: page.offset + page.requests.length < page.total,
    };
  } catch (error) {
    console.error("owner requests could not be listed", safeError(error));
    return { state: "unavailable" };
  }
};
