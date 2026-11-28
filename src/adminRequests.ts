import { createServerFn } from "@tanstack/react-start";

import { ownerViewData } from "~/ownerSession.server";

/**
 * What the browser may import: the shape of a request and the server function
 * that fetches one page of them. The passphrase, the cookie and the database
 * live in `ownerSession.server.ts`, which never reaches the browser.
 */

export type OwnerRequest = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  occasion: string;
  neededBy: string;
  details: string;
  marketingConsent: boolean;
  marketingConsentAt: string | null;
  received: string;
};

export type OwnerView =
  | { state: "not-configured" }
  | { state: "signed-out" }
  | { state: "unavailable" }
  | {
      state: "signed-in";
      requests: OwnerRequest[];
      total: number;
      pageSize: number;
      offset: number;
      hasNewer: boolean;
      hasOlder: boolean;
    };

/** Shut, ask for the passphrase, or one page of the list — decided on the server. */
export const getOwnerView = createServerFn()
  .inputValidator((data: unknown): { offset: number } => {
    const raw = Number((data as { offset?: unknown } | null | undefined)?.offset ?? 0);
    return { offset: Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0 };
  })
  .handler(async ({ data }): Promise<OwnerView> => await ownerViewData(data.offset));
