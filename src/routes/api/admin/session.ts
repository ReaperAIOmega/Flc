import { createFileRoute } from "@tanstack/react-router";

import { safeError } from "~/customOrders.server";
import {
  ipHash,
  isOwnerConfigured,
  overAttemptLimit,
  passphraseMatches,
  sessionCookieFor,
} from "~/ownerSession.server";

const PAGE = "/admin/requests";

const back = (error?: string): Response =>
  new Response(null, {
    status: 303,
    headers: { location: error ? `${PAGE}?error=${error}` : PAGE },
  });

/**
 * Checks the owner's passphrase on the server and, when it matches, sets the
 * signed httpOnly session cookie before sending her back to the requests page.
 * A plain form posts here, so the page works without JavaScript.
 */
export const Route = createFileRoute("/api/admin/session")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!isOwnerConfigured()) return back("unconfigured");

        let typed = "";
        try {
          const form = await request.formData();
          typed = String(form.get("passphrase") ?? "");
        } catch {
          return back("invalid");
        }
        if (!typed) return back("invalid");

        try {
          if (await overAttemptLimit(ipHash(request))) return back("rate");
        } catch (error) {
          console.error("owner passphrase attempt could not be counted", safeError(error));
          return back("unavailable");
        }

        if (!passphraseMatches(typed)) return back("invalid");

        const cookie = sessionCookieFor(request);
        if (!cookie) return back("unconfigured");

        return new Response(null, {
          status: 303,
          headers: {
            location: PAGE,
            "set-cookie": cookie,
            "cache-control": "private, no-store",
            pragma: "no-cache",
          },
        });
      },
    },
  },
});
