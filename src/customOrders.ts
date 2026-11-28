import { createServerFn } from "@tanstack/react-start";

import { createCustomOrderFromRequest } from "~/customOrders.server";

/**
 * What the browser may import: the shape of a request and the server function
 * that sends it. The database, the validation rules and the rate limiting live
 * in `customOrders.server.ts`, which never reaches the browser. The plain
 * form POST to `/api/custom-order` goes through the very same write path.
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

const clean = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

/**
 * Turns whatever arrived — a server-function payload or the raw fields of a
 * plain HTML form post — into the shape the validator expects. Shared by both
 * entry points so the two can never drift apart.
 */
export const parseCustomOrderInput = (data: unknown): CustomOrderInput => {
  const raw = (data ?? {}) as Record<string, unknown>;
  return {
    name: clean(raw.name),
    email: clean(raw.email).toLowerCase(),
    phone: clean(raw.phone),
    details: clean(raw.details),
    occasion: clean(raw.occasion),
    neededBy: clean(raw.neededBy),
    // A native form posts "on" for a ticked checkbox; the hydrated form sends a boolean.
    marketingConsent: raw.marketingConsent === true || raw.marketingConsent === "on",
  };
};

export const submitCustomOrder = createServerFn({ method: "POST" })
  .inputValidator(parseCustomOrderInput)
  .handler(async ({ data }): Promise<CustomOrderResult> => createCustomOrderFromRequest(data));
