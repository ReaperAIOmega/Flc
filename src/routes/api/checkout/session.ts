import { createFileRoute } from "@tanstack/react-router";
import { uuidPattern } from "~/catalog";
import { readCartPayload, sandboxCheckout } from "~/checkout.server";
import { privateJson } from "~/http.server";
import { isOwnerSignedIn } from "~/ownerSession.server";

export const Route = createFileRoute("/api/checkout/session")({
  server: { handlers: {
    POST: async ({ request }) => {
      if (!isOwnerSignedIn()) return privateJson({ error: "Owner sign-in is required for test checkout." }, 403);
      try {
        const payload = await readCartPayload(request);
        if (!payload?.lines.length || typeof payload.id !== "string" || !uuidPattern.test(payload.id)) {
          return privateJson({ error: "Invalid checkout request." }, 400);
        }
        return await sandboxCheckout(request, payload.id, payload.lines);
      } catch {
        return privateJson({ error: "Test checkout could not be started. Please retry." }, 503);
      }
    },
  } },
});
