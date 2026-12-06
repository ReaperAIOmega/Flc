import { createFileRoute } from "@tanstack/react-router";
import { uuidPattern } from "~/catalog";
import { privateJson } from "~/http.server";
import { isOwnerSignedIn } from "~/ownerSession.server";
import { csvField, operationsExport, saveOperation } from "~/operations.server";

export const Route = createFileRoute("/api/admin/operations")({
  server: { handlers: {
    GET: async ({ request }) => {
      if (!isOwnerSignedIn()) return privateJson({ error: "Owner sign-in required." }, 403);
      const kind = new URL(request.url).searchParams.get("export") ?? "";
      try {
        const data = await operationsExport(kind);
        if (!data) return privateJson({ error: "Unknown export." }, 404);
        const body = [data.headers, ...data.rows.map((row) => data.headers.map((key) => row[key]))]
          .map((row) => row.map(csvField).join(",")).join("\r\n") + "\r\n";
        return new Response(body, {
          headers: {
            "content-type": "text/csv; charset=utf-8",
            "content-disposition": `attachment; filename="flc-${kind}.csv"`,
            "cache-control": "private, no-store",
            "x-content-type-options": "nosniff",
          },
        });
      } catch {
        return privateJson({ error: "Export unavailable." }, 503);
      }
    },
    POST: async ({ request }) => {
      const site = request.headers.get("sec-fetch-site");
      if (!isOwnerSignedIn() || (site && site !== "same-origin" && site !== "none")) {
        return privateJson({ error: "Owner sign-in required." }, 403);
      }
      const form = await request.formData().catch(() => null);
      if (!form) return privateJson({ error: "Unreadable form." }, 400);
      const id = form.get("id");
      const product = form.get("intent") !== "request" && typeof id === "string" && uuidPattern.test(id) ? id : "";
      const params = new URLSearchParams(product ? { product } : {});
      const offset = form.get("offset");
      if (typeof offset === "string" && /^\d{1,7}$/.test(offset)) params.set("offset", offset);
      try {
        params.set(await saveOperation(form) ? "saved" : "error", "1");
      } catch {
        params.set("error", "1");
      }
      return new Response(null, {
        status: 303,
        headers: { location: `/admin/operations?${params}`, "cache-control": "private, no-store" },
      });
    },
  } },
});
