import { createFileRoute } from "@tanstack/react-router";

import { clientAddressKey } from "~/customOrders.server";
import { createLead } from "~/leads.server";
import { type LeadResult, parseLeadInput } from "~/leads";
import { FormRequestError, readBoundedForm } from "~/requestSecurity.server";

/**
 * The plain-HTML target of the "Join the list" form. The form posts here with
 * `method="post"`, so a visitor whose browser has not hydrated the page yet —
 * or who has JavaScript off — still gets the whole job done on the server.
 *
 * Nothing the visitor typed is ever put in a URL, a redirect or a log line: the
 * answer is rendered straight back as HTML.
 */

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
      <a href="/">Back to First Lady Creations</a>
    </div>
  </div>
</body>
</html>`;

const accepted = (): string =>
  page(
    "You are on the list",
    `<div class="card good">
      <p>Thank you — your email address has been added to the First Lady Creations list.</p>
      <p>If you ticked the box, you will hear about new collections and offers by email.</p>
    </div>`
  );

const refused = (result: Extract<LeadResult, { ok: false }>): string =>
  page(
    "Your email was not added",
    `<div class="card bad">
      <p>${escapeHtml(result.message)}</p>
    </div>
    <div class="card" style="margin-top:1.25rem">
      <p>Nothing has been saved. Your email address is not stored anywhere until the form is
      accepted, and it is never put in the address bar.</p>
    </div>`
  );

export const Route = createFileRoute("/api/join-list")({
  server: {
    handlers: {
      // Only a POST can add an address. A GET here is answered, never acted on.
      GET: async () =>
        new Response(
          page(
            "Nothing here",
            `<div class="card"><p>This address only accepts the join-the-list form. Please use
            the form itself.</p></div>`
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
          raw = {
            email: String(form.get("email") ?? ""),
            marketingConsent: form.get("marketingConsent") === "on" ? "on" : "",
          };
        } catch (error) {
          if (error instanceof FormRequestError) return error.response();
          return new Response(
            page(
              "Your email was not added",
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

        const result = await createLead(parseLeadInput(raw), clientAddressKey(request.headers));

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
