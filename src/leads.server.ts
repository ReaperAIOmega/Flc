import { getRequest } from "@tanstack/react-start/server";

import { clientAddressKey, safeError } from "~/customOrders.server";
import { sql } from "~/db";
import type { LeadInput, LeadResult, LeadView, OwnerLead } from "~/leads";
import { isOwnerConfigured, isOwnerSignedIn, markOwnerPrivate } from "~/ownerSession.server";

/**
 * Server-only side of the "Join the list" form: the email rule, the rate
 * limiting, the Postgres insert, and the owner-only read behind the same
 * passphrase session as `/admin/requests`.
 *
 * Nothing here is imported by browser code — the hydrated form reaches it
 * through `submitLead` and the plain form POST through `/api/join-list`.
 */

/** How many joins one address may make per window, and how long the window is. */
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MINUTES = 60;
/** Total joins per window across every address, so one address cannot hide in the crowd.
 *  Raised from 60 to 400 for the two-day market: a busy booth scanning a QR sign can
 *  plausibly pass 60 joins in an hour, and turning away a real customer to save a
 *  database row is the wrong trade. The 5-per-address ceiling still bounds a single abuser. */
const GLOBAL_RATE_LIMIT_MAX = 400;
const GLOBAL_RATE_KEY = "global:all-joins";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** The page size the owner sees, and the hard ceiling the read enforces. */
const LEADS_PAGE_SIZE = 50;
const LEADS_MAX_PAGE_SIZE = 200;

/** Creates the lead tables, once per server process. */
let schemaReady: Promise<void> | undefined;
export const ensureLeadSchema = (): Promise<void> => {
  schemaReady ??= (async () => {
    const query = sql();
    await query`
      create table if not exists mailing_list_leads (
        id uuid primary key default gen_random_uuid(),
        email text not null,
        marketing_consent boolean not null default false,
        marketing_consent_at timestamptz,
        created_at timestamptz not null default now()
      )
    `;
    // One row per address, whatever case it was typed in.
    await query`
      create unique index if not exists mailing_list_leads_email_lower
        on mailing_list_leads (lower(email))
    `;
    await query`
      create table if not exists mailing_list_rate_limits (
        ip_hash text not null,
        created_at timestamptz not null default now()
      )
    `;
    await query`
      create index if not exists mailing_list_rate_limits_ip_time
        on mailing_list_rate_limits (ip_hash, created_at)
    `;
  })().catch((error) => {
    // Let the next request try again rather than caching a broken promise.
    schemaReady = undefined;
    throw error;
  });
  return schemaReady;
};

/** The one set of rules, used by both entry points. */
const validate = (input: LeadInput): { email?: string } => {
  if (!input.email) return { email: "Please enter your email address." };
  if (!EMAIL_PATTERN.test(input.email)) return { email: "Please enter a valid email address." };
  if (input.email.length > 254) return { email: "That email address is too long." };
  return {};
};

/**
 * The one write path: validate, rate limit, store. The hydrated form and the
 * no-JavaScript POST both come through here, so both get identical rules.
 */
export const createLead = async (data: LeadInput, addressKey: string): Promise<LeadResult> => {
  try {
    await ensureLeadSchema();

    const fieldErrors = validate(data);
    if (fieldErrors.email) {
      return { ok: false, message: "Please check your email address and send again.", fieldErrors };
    }

    const query = sql();

    // Count this attempt against the address and against the whole form, then
    // refuse if either is over its limit.
    await query`
      insert into mailing_list_rate_limits (ip_hash)
      values (${addressKey}), (${GLOBAL_RATE_KEY})
    `;
    const [recent] = await query`
      select
        count(*) filter (where ip_hash = ${addressKey})::int as attempts,
        count(*) filter (where ip_hash = ${GLOBAL_RATE_KEY})::int as total_attempts
      from mailing_list_rate_limits
      where ip_hash in (${addressKey}, ${GLOBAL_RATE_KEY})
        and created_at > now() - ${`${RATE_LIMIT_WINDOW_MINUTES} minutes`}::interval
    `;
    if (Number(recent?.attempts ?? 0) > RATE_LIMIT_MAX) {
      return {
        ok: false,
        message: "Too many sign-ups from this connection. Please try again in an hour.",
      };
    }
    if (Number(recent?.total_attempts ?? 0) > GLOBAL_RATE_LIMIT_MAX) {
      return {
        ok: false,
        message: "The sign-up form is very busy right now. Please try again a little later.",
      };
    }

    // Keep the counter table small; it only needs the current window.
    await query`
      delete from mailing_list_rate_limits
      where created_at < now() - interval '2 days'
    `;

    // An address that is already on the list is not added twice. A tick this
    // time records consent that was not given before; consent already given is
    // never cleared here.
    const [existing] = await query`
      select id, marketing_consent
      from mailing_list_leads
      where lower(email) = ${data.email}
      limit 1
    `;
    if (existing?.id) {
      if (data.marketingConsent && existing.marketing_consent !== true) {
        await query`
          update mailing_list_leads
          set marketing_consent = true, marketing_consent_at = now()
          where id = ${existing.id}
        `;
      }
      return { ok: true };
    }

    const [inserted] = await query`
      insert into mailing_list_leads (email, marketing_consent, marketing_consent_at)
      values (
        ${data.email},
        ${data.marketingConsent},
        ${data.marketingConsent ? new Date().toISOString() : null}::timestamptz
      )
      returning id
    `;
    if (!inserted?.id) {
      return { ok: false, message: "Your email could not be saved. Please try again." };
    }

    return { ok: true };
  } catch (error) {
    // Fixed label plus the error's name and code only: no message, no values.
    console.error("mailing list join failed", safeError(error));
    return {
      ok: false,
      message: "Your email could not be added just now. Please try again in a moment.",
    };
  }
};

/** What the hydrated form calls: the same write path, keyed on this request's address. */
export const createLeadFromRequest = async (data: LeadInput): Promise<LeadResult> =>
  createLead(data, clientAddressKey(getRequest().headers));

/**
 * One page of captured leads, newest first, with the total. The session is
 * checked here, at the query boundary, so no caller can read rows without a
 * verified owner session.
 */
export const listLeads = async (
  options: { limit?: number; offset?: number } = {}
): Promise<{ leads: OwnerLead[]; total: number; limit: number; offset: number }> => {
  if (!isOwnerConfigured() || !isOwnerSignedIn()) {
    throw new Error("owner session required");
  }

  const requested = Number.isFinite(options.limit) ? Math.floor(Number(options.limit)) : NaN;
  const limit = Math.min(
    LEADS_MAX_PAGE_SIZE,
    Math.max(1, Number.isNaN(requested) ? LEADS_PAGE_SIZE : requested)
  );
  const requestedOffset = Number.isFinite(options.offset) ? Math.floor(Number(options.offset)) : 0;
  const offset = Math.max(0, Number.isNaN(requestedOffset) ? 0 : requestedOffset);

  await ensureLeadSchema();
  const query = sql();
  const rows = await query`
    select
      id,
      email,
      marketing_consent,
      case
        when marketing_consent_at is null then null
        else to_char(marketing_consent_at at time zone 'America/New_York', 'Mon DD, YYYY')
      end as consent_at,
      to_char(created_at at time zone 'America/New_York', 'Mon DD, YYYY "at" HH12:MI AM') as joined
    from mailing_list_leads
    order by created_at desc, id desc
    limit ${limit} offset ${offset}
  `;
  const [counted] = await query`select count(*)::int as total from mailing_list_leads`;

  return {
    leads: rows.map((row) => ({
      id: String(row.id),
      email: String(row.email),
      marketingConsent: row.marketing_consent === true,
      marketingConsentAt: row.consent_at ? String(row.consent_at) : null,
      joined: String(row.joined),
    })),
    total: Number(counted?.total ?? 0),
    limit,
    offset,
  };
};

/** What the owner's leads page shows: shut, ask for the passphrase, or the list. */
export const leadListViewData = async (offset = 0): Promise<LeadView> => {
  // Every answer from this page is owner-private, including "not configured".
  markOwnerPrivate();

  if (!isOwnerConfigured()) return { state: "not-configured" };
  if (!isOwnerSignedIn()) return { state: "signed-out" };

  try {
    const page = await listLeads({ offset });
    return {
      state: "signed-in",
      leads: page.leads,
      total: page.total,
      pageSize: page.limit,
      offset: page.offset,
      hasNewer: page.offset > 0,
      hasOlder: page.offset + page.leads.length < page.total,
    };
  } catch (error) {
    console.error("mailing list leads could not be listed", safeError(error));
    return { state: "unavailable" };
  }
};
