import { createFileRoute } from "@tanstack/react-router";
import { readCartPayload } from "~/checkout.server";
import { privateJson } from "~/http.server";
import { catalogOffers } from "~/db-catalog.server";

export const Route = createFileRoute("/api/checkout/quote")({
  server: { handlers: {
    POST: async ({ request }) => {
      const payload = await readCartPayload(request);
      if (!payload) return privateJson({ error: "Invalid cart." }, 400);
      try {
        return privateJson({ offers: await catalogOffers(payload.lines.map((line) => line.sku)) });
      } catch {
        return privateJson({ error: "Prices and availability could not be checked." }, 503);
      }
    },
  } },
});
