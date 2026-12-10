import { createFileRoute } from "@tanstack/react-router";

/** Permanent NFC/QR entry. Keep this route even when the homepage changes. */
export const Route = createFileRoute("/connect")({
  server: {
    handlers: {
      GET: async () => new Response(null, {
        status: 307,
        headers: { location: "/", "cache-control": "no-store" },
      }),
    },
  },
});
