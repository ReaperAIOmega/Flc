import { createFileRoute } from "@tanstack/react-router";

import { isOwnerConfigured, isOwnerSignedIn } from "~/ownerSession.server";
import { writeResponse } from "~/productWriteResponse";
import { FormRequestError, readBoundedForm, requireSameOrigin } from "~/requestSecurity.server";
import {
  addressKeyFor,
  createProduct,
  deleteProduct,
  deleteProductPhoto,
  updateProduct,
  type FormBody,
} from "~/products.server";

const LIST = "/admin/products";
const NEW = "/admin/products/new";

const signedOut = (): Response =>
  new Response(null, {
    status: 303,
    headers: { location: `${LIST}?error=signin`, "cache-control": "private, no-store" },
  });

const unreadable = (back: string): Response =>
  new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Not saved</title></head>` +
      `<body><p>That form could not be read, so nothing was saved. Please go back and try again.</p>` +
      `<p><a href="${back}">Back</a></p></body></html>`,
    {
      status: 400,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "private, no-store",
      },
    }
  );

const editPage = (id: string): string => `${LIST}/${encodeURIComponent(id)}/edit`;

/**
 * The one write endpoint for the product manager: create, save, delete a photo
 * and delete a piece. Owner only, rate limited per address exactly like the
 * intake form, and every answer is private.
 */
export const Route = createFileRoute("/api/admin/products")({
  server: {
    handlers: {
      GET: async () =>
        new Response("Use the product manager forms. This address only accepts them.", {
          status: 405,
          headers: {
            "content-type": "text/plain; charset=utf-8",
            allow: "POST",
            "cache-control": "private, no-store",
          },
        }),
      POST: async ({ request }) => {
        if (!isOwnerConfigured() || !isOwnerSignedIn()) return signedOut();

        let form: FormData;
        try {
          requireSameOrigin(request);
          form = await readBoundedForm(request, 49 * 1024 * 1024);
        } catch (error) {
          if (error instanceof FormRequestError) return error.response();
          return unreadable(LIST);
        }

        const body = form as unknown as FormBody;
        const intent = String(form.get("intent") ?? "create");
        const id = String(form.get("id") ?? "");
        const addressKey = addressKeyFor(request);

        if (intent === "create") {
          const result = await createProduct(body, addressKey);
          return writeResponse(result, {
            successLocation: `${LIST}?ok=created`,
            backLocation: NEW,
            backLabel: "Back to the new piece form",
          });
        }

        if (intent === "delete") {
          const result = await deleteProduct(id, addressKey);
          return writeResponse(result, {
            successLocation: `${LIST}?ok=deleted`,
            backLocation: editPage(id),
            backLabel: "Back to the piece",
          });
        }

        if (intent === "remove-photo") {
          const result = await deleteProductPhoto(id, String(form.get("photoId") ?? ""), addressKey);
          return writeResponse(result, {
            successLocation: `${editPage(id)}?ok=photo-removed`,
            backLocation: editPage(id),
            backLabel: "Back to the piece",
          });
        }

        const result = await updateProduct(id, body, addressKey);
        return writeResponse(result, {
          successLocation: `${editPage(id)}?ok=saved`,
          backLocation: editPage(id),
          backLabel: "Back to the piece",
        });
      },
    },
  },
});
