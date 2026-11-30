import { createServerFn } from "@tanstack/react-start";

import { createLeadFromRequest, leadListViewData } from "~/leads.server";

/**
 * What the browser may import: the shape of a "Join the list" entry and the
 * server functions that send and read it. The database, the validation and the
 * rate limiting live in `leads.server.ts`, which never reaches the browser.
 */

export type LeadInput = {
  email: string;
  /** Never pre-ticked: the visitor has to choose it. */
  marketingConsent: boolean;
};

export type LeadResult =
  | { ok: true }
  | { ok: false; message: string; fieldErrors?: { email?: string } };

export type OwnerLead = {
  id: string;
  email: string;
  marketingConsent: boolean;
  marketingConsentAt: string | null;
  joined: string;
};

export type LeadView =
  | { state: "not-configured" }
  | { state: "signed-out" }
  | { state: "unavailable" }
  | {
      state: "signed-in";
      leads: OwnerLead[];
      total: number;
      pageSize: number;
      offset: number;
      hasNewer: boolean;
      hasOlder: boolean;
    };

const clean = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

/**
 * Turns whatever arrived — a server-function payload or the raw fields of a
 * plain HTML form post — into the shape the validator expects, so both entry
 * points share one set of rules.
 */
export const parseLeadInput = (data: unknown): LeadInput => {
  const raw = (data ?? {}) as Record<string, unknown>;
  return {
    email: clean(raw.email).toLowerCase(),
    // A native form posts "on" for a ticked checkbox; the hydrated form sends a boolean.
    marketingConsent: raw.marketingConsent === true || raw.marketingConsent === "on",
  };
};

export const submitLead = createServerFn({ method: "POST" })
  .validator(parseLeadInput)
  .handler(async ({ data }): Promise<LeadResult> => createLeadFromRequest(data));

/** One page of captured leads — shut, ask for the passphrase, or the list. */
export const getLeadView = createServerFn()
  .validator((data: unknown): { offset: number } => {
    const raw = Number((data as { offset?: unknown } | null | undefined)?.offset ?? 0);
    return { offset: Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0 };
  })
  .handler(async ({ data }): Promise<LeadView> => await leadListViewData(data.offset));
