import { createFileRoute } from "@tanstack/react-router";

import { clearSessionCookie } from "~/ownerSessionToken.server";
import { FormRequestError, requireSameOrigin } from "~/requestSecurity.server";

const PAGE = "/admin/requests";

const privateHeaders = (extra: Record<string, string> = {}): Record<string, string> => ({
  "cache-control": "private, no-store",
  pragma: "no-cache",
  ...extra,
});

/**
 * Signs the owner out: clears the session cookie with the same attributes it
 * was set with and a zero max-age, then sends her back to the requests page.
 * Only a POST does this — a GET (a prefetched link, say) must never sign her out.
 */
export const Route = createFileRoute("/api/admin/logout")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          requireSameOrigin(request);
        } catch (error) {
          if (error instanceof FormRequestError) return error.response();
          throw error;
        }
        return new Response(null, {
          status: 303,
          headers: privateHeaders({
            location: PAGE,
            "set-cookie": clearSessionCookie(new URL(request.url).host),
          }),
        });
      },
      GET: async () =>
        new Response("Use the Sign out button on the requests page.", {
          status: 405,
          headers: privateHeaders({ "content-type": "text/plain; charset=utf-8", allow: "POST" }),
        }),
    },
  },
});
