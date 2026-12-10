import { createFileRoute } from "@tanstack/react-router";

import {
  type CustomOrderField,
  type CustomOrderResult,
  parseCustomOrderInput,
} from "~/customOrders";
import { clientAddressKey, createCustomOrder } from "~/customOrders.server";
import { FormRequestError, readBoundedForm } from "~/requestSecurity.server";

/**
 * The plain-HTML target of the custom-order form. The form posts here with
 * `method="post"`, so a customer whose browser has not hydrated the page yet —
 * or who has JavaScript off — still gets the whole job done on the server.
 *
 * Nothing customer-supplied is ever put in a URL, a redirect or a log line: the
 * answer is rendered straight back as HTML, and a refusal names only the fields
 * that failed.
 */

const FORM_FIELDS = ["name", "email", "phone", "details", "occasion", "neededBy"] as const;

const FIELD_LABEL: Record<CustomOrderField, string> = {
  name: "Your name",
  email: "Email",
  phone: "Phone",
  details: "What would you like made?",
  occasion: "Occasion",
  neededBy: "Needed by",
};

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const page = (title: string, body: string): string => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<title>${escapeHtml(title)} — First Lady Creations</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body {
    margin: 0; min-height: 100dvh; padding: 2.5rem 1.25rem;
    background: #050505; color: #f2efe8;
    font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
    line-height: 1.6;
  }
  .wrap { max-width: 26rem; margin: 0 auto; }
  .brand { font-size: 0.6rem; letter-spacing: 0.4em; text-transform: uppercase; color: #b9b3a6; }
  h1 {
    margin: 0.75rem 0 0; font-size: 1.35rem; line-height: 1.3;
    letter-spacing: 0.12em; text-transform: uppercase; color: #f2efe8;
  }
  .gold { color: #c9a227; }
  .rule { display: block; width: 5rem; height: 1px; margin: 1rem 0 1.5rem;
    background: linear-gradient(90deg, transparent, #c9a227, transparent); }
  .card {
    border: 1px solid #3a352a; background: #111008; padding: 1.5rem 1.25rem;
    border-radius: 2px;
  }
  .card.good { border-color: rgba(201, 162, 39, 0.45); }
  .card.bad { border-color: #7a3b3b; background: #1a0f0f; }
  p { margin: 0 0 0.9rem; font-size: 0.95rem; }
  p:last-child { margin-bottom: 0; }
  ul { margin: 0.75rem 0 0; padding-left: 1.15rem; font-size: 0.85rem; color: #f0b8b8; }
  li { margin-bottom: 0.35rem; }
  .links { margin-top: 1.75rem; display: flex; flex-direction: column; gap: 0.9rem; }
  a { color: #c9a227; font-size: 0.65rem; letter-spacing: 0.24em; text-transform: uppercase; }
</style>
</head>
<body>
  <div class="wrap">
    <p class="brand">First Lady Creations</p>
    <h1>${escapeHtml(title)}</h1>
    <span class="rule"></span>
    ${body}
    <div class="links">
      <a href="/custom-order">&larr; Back to the request form</a>
      <a href="/">Back to First Lady Creations</a>
    </div>
  </div>
</body>
</html>`;

const accepted = (): string =>
  page(
    "Request received",
    `<div class="card good">
      <p>Thank you — your custom-order request has been saved.</p>
      <p>Porscha Nicole reviews every request personally and will be in touch by email within a
      few days to talk through the details.</p>
    </div>`
  );

const refused = (result: Extract<CustomOrderResult, { ok: false }>): string => {
  const failed = (Object.keys(result.fieldErrors ?? {}) as CustomOrderField[]).filter(
    (field) => result.fieldErrors?.[field]
  );
  const list =
    failed.length > 0
      ? `<ul>${failed
          .map((field) => `<li>${escapeHtml(FIELD_LABEL[field] ?? "That field")}</li>`)
          .join("")}</ul>`
      : "";
  return page(
    "Your request was not sent",
    `<div class="card bad">
      <p>${escapeHtml(result.message)}</p>
      ${list}
    </div>
    <div class="card" style="margin-top:1.25rem">
      <p>Nothing has been saved yet. Your details are not stored anywhere until the form is
      accepted, and they are never put in the address bar.</p>
    </div>`
  );
};

export const Route = createFileRoute("/api/custom-order")({
  server: {
    handlers: {
      // Only a POST can create a request. A GET here is answered, never acted on.
      GET: async () =>
        new Response(
          page(
            "Nothing here",
            `<div class="card"><p>This address only accepts the request form. Please use the
            form itself.</p></div>`
          ),
          {
            status: 405,
            headers: {
              "content-type": "text/html; charset=utf-8",
              "cache-control": "no-store",
              allow: "POST",
            },
          }
        ),
      POST: async ({ request }) => {
        let raw: Record<string, string> = {};
        try {
          const form = await readBoundedForm(request);
          raw = Object.fromEntries(
            FORM_FIELDS.map((field) => [field, String(form.get(field) ?? "")])
          );
          raw.marketingConsent = form.get("marketingConsent") === "on" ? "on" : "";
        } catch (error) {
          if (error instanceof FormRequestError) return error.response();
          return new Response(
            page(
              "Your request was not sent",
              `<div class="card bad"><p>That form could not be read. Please go back and send it
              again.</p></div>`
            ),
            {
              status: 400,
              headers: {
                "content-type": "text/html; charset=utf-8",
                "cache-control": "no-store",
              },
            }
          );
        }

        const result = await createCustomOrder(
          parseCustomOrderInput(raw),
          clientAddressKey(request.headers)
        );

        return new Response(result.ok ? accepted() : refused(result), {
          status: result.ok ? 200 : 400,
          headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "no-store",
          },
        });
      },
    },
  },
});
