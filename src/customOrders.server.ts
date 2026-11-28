import { createHash } from "node:crypto";

import { getRequest } from "@tanstack/react-start/server";

import type { CustomOrderField, CustomOrderInput, CustomOrderResult } from "~/customOrders";
import { sql } from "~/db";

/**
 * Server-only side of the custom-order request form: the shared validation, the
 * rate limiting and the Postgres insert. Nothing here is imported by browser
 * code — the hydrated form reaches it through `submitCustomOrder`, and the
 * plain form POST reaches it through `/api/custom-order`.
 */

/** How many requests one address may make per window, and how long the window is. */
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MINUTES = 60;
/** Total intake per window across every address, so one address cannot hide in the crowd. */
const GLOBAL_RATE_LIMIT_MAX = 60;
const GLOBAL_RATE_KEY = "global:all-intake";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_PATTERN = /^[0-9+().\-\s]{5,40}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
/** At most this many `x-forwarded-for` hops are ever looked at. */
const MAX_FORWARDED_HOPS = 8;
const IP_SHAPE = /^[0-9a-fA-F:.\[\]%]+$/;

/** Creates the two tables the form needs, once per server process. */
let schemaReady: Promise<void> | undefined;
export const ensureSchema = (): Promise<void> => {
  schemaReady ??= (async () => {
    const query = sql();
    await query`
      create table if not exists custom_order_requests (
        id uuid primary key default gen_random_uuid(),
        name text not null,
        email text not null,
        phone text,
        details text not null,
        occasion text not null,
        needed_by date not null,
        marketing_consent boolean not null default false,
        marketing_consent_at timestamptz,
        created_at timestamptz not null default now()
      )
    `;
    await query`
      create table if not exists custom_order_rate_limits (
        ip_hash text not null,
        created_at timestamptz not null default now()
      )
    `;
    await query`
      create index if not exists custom_order_rate_limits_ip_time
        on custom_order_rate_limits (ip_hash, created_at)
    `;
  })().catch((error) => {
    // Let the next request try again rather than caching a broken promise.
    schemaReady = undefined;
    throw error;
  });
  return schemaReady;
};

/**
 * The address the platform's own proxy saw last, hashed. The earlier entries of
 * `x-forwarded-for` are whatever the client chose to send, so they are never
 * used as the rate-limit key. When nothing usable is present every caller
 * shares one constant key.
 */
export const clientAddressKey = (headers: Headers): string => {
  const hops = (headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((hop) => hop.trim())
    .filter(Boolean)
    .slice(-MAX_FORWARDED_HOPS);
  const candidate =
    hops[hops.length - 1] ||
    headers.get("cf-connecting-ip")?.trim() ||
    headers.get("x-real-ip")?.trim() ||
    "";
  const usable = candidate.length > 0 && candidate.length <= 45 && IP_SHAPE.test(candidate);
  return createHash("sha256").update(usable ? candidate : "unknown").digest("hex");
};

/** Only the error's name and code reach a log line — never its message or values. */
export const safeError = (error: unknown): { name: string; code?: string } => {
  const name = error instanceof Error ? error.name : "UnknownError";
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" ? { name, code } : { name };
};

const todayIso = (): string => new Date().toISOString().slice(0, 10);

/** The one set of field rules, used by both entry points. */
const validate = (input: CustomOrderInput): Partial<Record<CustomOrderField, string>> => {
  const errors: Partial<Record<CustomOrderField, string>> = {};

  if (input.name.length < 2) errors.name = "Please tell us your name.";
  else if (input.name.length > 120) errors.name = "Please keep your name under 120 characters.";

  if (!EMAIL_PATTERN.test(input.email)) errors.email = "Please enter a valid email address.";
  else if (input.email.length > 254) errors.email = "That email address is too long.";

  if (input.phone && !PHONE_PATTERN.test(input.phone))
    errors.phone = "Please enter a phone number using digits only, or leave it blank.";

  if (input.details.length < 10)
    errors.details = "Please describe what you would like made (at least 10 characters).";
  else if (input.details.length > 2000) errors.details = "Please keep the description under 2000 characters.";

  if (!input.occasion) errors.occasion = "Please tell us the occasion.";
  else if (input.occasion.length > 120) errors.occasion = "Please keep the occasion under 120 characters.";

  if (!DATE_PATTERN.test(input.neededBy)) errors.neededBy = "Please choose the date you need it by.";
  else {
    const parsed = new Date(`${input.neededBy}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== input.neededBy) {
      errors.neededBy = "That date is not a real date.";
    } else if (input.neededBy < todayIso()) {
      errors.neededBy = "Please choose a date in the future.";
    }
  }

  return errors;
};

/**
 * The one write path: validate, rate limit, insert. The hydrated form and the
 * no-JavaScript POST both come through here, so both get identical rules.
 */
export const createCustomOrder = async (
  data: CustomOrderInput,
  addressKey: string
): Promise<CustomOrderResult> => {
  try {
    await ensureSchema();

    const fieldErrors = validate(data);
    if (Object.keys(fieldErrors).length > 0) {
      return {
        ok: false,
        message: "Please check the highlighted fields and send again.",
        fieldErrors,
      };
    }

    const query = sql();

    // Count this attempt against the address and against the whole intake, then
    // refuse if either is over its limit.
    await query`
      insert into custom_order_rate_limits (ip_hash)
      values (${addressKey}), (${GLOBAL_RATE_KEY})
    `;
    const [recent] = await query`
      select
        count(*) filter (where ip_hash = ${addressKey})::int as attempts,
        count(*) filter (where ip_hash = ${GLOBAL_RATE_KEY})::int as total_attempts
      from custom_order_rate_limits
      where ip_hash in (${addressKey}, ${GLOBAL_RATE_KEY})
        and created_at > now() - ${`${RATE_LIMIT_WINDOW_MINUTES} minutes`}::interval
    `;
    if (Number(recent?.attempts ?? 0) > RATE_LIMIT_MAX) {
      return {
        ok: false,
        message: "Too many requests from this connection. Please try again in an hour.",
      };
    }
    if (Number(recent?.total_attempts ?? 0) > GLOBAL_RATE_LIMIT_MAX) {
      return {
        ok: false,
        message: "The request form is very busy right now. Please try again a little later.",
      };
    }

    // Keep the counter table small; it only needs the current window.
    await query`
      delete from custom_order_rate_limits
      where created_at < now() - interval '2 days'
    `;

    const [inserted] = await query`
      insert into custom_order_requests (
        name, email, phone, details, occasion, needed_by,
        marketing_consent, marketing_consent_at
      ) values (
        ${data.name},
        ${data.email},
        ${data.phone || null},
        ${data.details},
        ${data.occasion},
        ${data.neededBy}::date,
        ${data.marketingConsent},
        ${data.marketingConsent ? new Date().toISOString() : null}::timestamptz
      )
      returning id
    `;

    if (!inserted?.id) {
      return { ok: false, message: "Your request could not be saved. Please try again." };
    }

    return { ok: true };
  } catch (error) {
    // Fixed label plus the error's name and code only: no message, no values.
    console.error("custom order request failed", safeError(error));
    return {
      ok: false,
      message: "Your request could not be sent just now. Please try again in a moment.",
    };
  }
};

/** What the hydrated form calls: the same write path, keyed on this request's address. */
export const createCustomOrderFromRequest = async (
  data: CustomOrderInput
): Promise<CustomOrderResult> => createCustomOrder(data, clientAddressKey(getRequest().headers));
