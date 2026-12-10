import { createFileRoute } from "@tanstack/react-router";

import { safeError } from "~/customOrders.server";
import { FormRequestError, readBoundedForm, requireSameOrigin } from "~/requestSecurity.server";
import {
  ipHash,
  isOwnerConfigured,
  overAttemptLimit,
  passphraseMatches,
  sessionCookieFor,
} from "~/ownerSession.server";

const PAGE = "/admin/requests";

/**
 * Where to send her back to. Only a plain path on this site is accepted, so the
 * form's hidden field can never turn this route into an open redirect.
 */
const returnPath = (value: unknown): string => {
  const candidate = typeof value === "string" ? value : "";
  if (!/^\/[A-Za-z0-9._~\-/]*$/.test(candidate) || candidate.startsWith("//")) return PAGE;
  return candidate;
};

const back = (to: string, error?: string): Response =>
  new Response(null, {
    status: 303,
    headers: {
      location: error ? `${to}?error=${error}` : to,
      "cache-control": "private, no-store",
      pragma: "no-cache",
    },
  });

/**
 * Checks the owner's passphrase on the server and, when it matches, sets the
 * signed httpOnly session cookie before sending her back to the page she came
 * from (the requests page by default). A plain form posts here, so the pages
 * work without JavaScript.
 */
export const Route = createFileRoute("/api/admin/session")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!isOwnerConfigured()) return back(PAGE, "unconfigured");

        let typed = "";
        let target = PAGE;
        try {
          requireSameOrigin(request);
          const form = await readBoundedForm(request);
          typed = String(form.get("passphrase") ?? "");
          target = returnPath(form.get("next"));
        } catch (error) {
          if (error instanceof FormRequestError) return error.response();
          return back(PAGE, "invalid");
        }
        if (!typed) return back(target, "invalid");

        try {
          if (await overAttemptLimit(ipHash(request))) return back(target, "rate");
        } catch (error) {
          console.error("owner passphrase attempt could not be counted", safeError(error));
          return back(target, "unavailable");
        }

        if (!passphraseMatches(typed)) return back(target, "invalid");

        const cookie = sessionCookieFor(request);
        if (!cookie) return back(PAGE, "unconfigured");

        return new Response(null, {
          status: 303,
          headers: {
            location: target,
            "set-cookie": cookie,
            "cache-control": "private, no-store",
            pragma: "no-cache",
          },
        });
      },
    },
  },
});
