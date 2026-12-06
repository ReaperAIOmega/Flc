import { createFileRoute } from "@tanstack/react-router";
import { sandboxWebhook } from "~/checkout.server";
import { privateJson } from "~/http.server";

export const Route = createFileRoute("/api/checkout/webhook")({
  server: { handlers: {
    POST: async ({ request }) => {
      try {
        return await sandboxWebhook(request);
      } catch {
        return privateJson({ error: "Event could not be recorded. Please retry." }, 503);
      }
    },
  } },
});
