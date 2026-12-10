import { createFileRoute } from "@tanstack/react-router";

import { getFile } from "~/files";
import { contentTypeForKey, photoObject } from "~/products.server";

/**
 * Serves one stored photo by its row id. The bucket stays private: the browser
 * asks this route, and the server fetches the object. A photo of an unpublished
 * piece is only served to the signed-in owner, which is how the edit form
 * previews it.
 */
export const Route = createFileRoute("/api/product-photo/$photoId")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const notFound = (): Response =>
          new Response("Photo not found.", {
            status: 404,
            headers: {
              "content-type": "text/plain; charset=utf-8",
              "cache-control": "private, no-store",
            },
          });

        let object: { key: string } | null = null;
        try {
          object = await photoObject(params.photoId);
        } catch (error) {
          console.error("photo could not be looked up", {
            name: error instanceof Error ? error.name : "UnknownError",
          });
          return new Response("The photo could not be loaded just now.", {
            status: 503,
            headers: {
              "content-type": "text/plain; charset=utf-8",
              "cache-control": "private, no-store",
            },
          });
        }
        if (!object) return notFound();

        let bytes: Uint8Array | null;
        try {
          bytes = await getFile(object.key);
        } catch (error) {
          console.error("photo storage unavailable", {
            name: error instanceof Error ? error.name : "UnknownError",
          });
          return new Response("The photo could not be loaded just now.", {
            status: 503,
            headers: { "cache-control": "private, no-store", "content-type": "text/plain; charset=utf-8" },
          });
        }
        if (!bytes) return notFound();

        return new Response(bytes as unknown as BodyInit, {
          status: 200,
          headers: {
            "content-type": contentTypeForKey(object.key),
            "content-length": String(bytes.byteLength),
            // Publication can be revoked at any time. Shared caches must never
            // replay a formerly public photo after the owner unpublishes it.
            "cache-control": "private, no-store",
            vary: "Cookie",
            "x-content-type-options": "nosniff",
          },
        });
      },
    },
  },
});
