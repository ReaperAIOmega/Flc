import { createHash } from "node:crypto";

import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

import { sql } from "~/db";

/**
 * Server side of the custom-order request form. The browser never touches the
 * database: it calls `submitCustomOrder`, which validates everything again on
 * the server, limits how often one address can submit, and only reports success
 * once the row is really in Postgres.
 */

export type CustomOrderInput = {
  name: string;
  email: string;
  phone: string;
  details: string;
  occasion: string;
  neededBy: string;
  marketingConsent: boolean;
};

export type CustomOrderField = keyof Omit<CustomOrderInput, "marketingConsent">;

export type CustomOrderResult =
  | { ok: true }
  | { ok: false; message: string; fieldErrors?: Partial<Record<CustomOrderField, string>> };

/** How many requests one address may make per window, and how long the window is. */
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MINUTES = 60;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_PATTERN = /^[0-9+().\-\s]{5,40}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const clean = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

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

/** The visitor's address, hashed: the form never stores the raw IP. */
const clientIpHash = (): string => {
  const headers = getRequest().headers;
  const forwarded = headers.get("x-forwarded-for") ?? "";
  const ip =
    forwarded.split(",")[0]?.trim() ||
    headers.get("cf-connecting-ip") ||
    headers.get("x-real-ip") ||
    "unknown";
  return createHash("sha256").update(ip).digest("hex");
};

const todayIso = (): string => new Date().toISOString().slice(0, 10);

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

export const submitCustomOrder = createServerFn({ method: "POST" })
  .inputValidator((data: unknown): CustomOrderInput => {
    const raw = (data ?? {}) as Record<string, unknown>;
    return {
      name: clean(raw.name),
      email: clean(raw.email).toLowerCase(),
      phone: clean(raw.phone),
      details: clean(raw.details),
      occasion: clean(raw.occasion),
      neededBy: clean(raw.neededBy),
      marketingConsent: raw.marketingConsent === true,
    };
  })
  .handler(async ({ data }): Promise<CustomOrderResult> => {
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
      const ipHash = clientIpHash();

      // Count this attempt against the address, then refuse if it is over the limit.
      await query`insert into custom_order_rate_limits (ip_hash) values (${ipHash})`;
      const [recent] = await query`
        select count(*)::int as attempts
        from custom_order_rate_limits
        where ip_hash = ${ipHash}
          and created_at > now() - ${`${RATE_LIMIT_WINDOW_MINUTES} minutes`}::interval
      `;
      if (Number(recent?.attempts ?? 0) > RATE_LIMIT_MAX) {
        return {
          ok: false,
          message: "Too many requests from this connection. Please try again in an hour.",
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
      console.error("custom order request failed", error);
      return {
        ok: false,
        message: "Your request could not be sent just now. Please try again in a moment.",
      };
    }
  });
