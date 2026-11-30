import type { WriteResult } from "~/products.server";

/**
 * Server-only: turns a product write into either a redirect to the page the
 * owner expects, or a readable page saying exactly what went wrong and what to
 * do next. Every answer is owner-private.
 */

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (character) => ESCAPES[character] ?? character);

const privateHeaders = (extra: Record<string, string> = {}): Record<string, string> => ({
  "cache-control": "private, no-store",
  pragma: "no-cache",
  ...extra,
});

const page = (title: string, body: string): string => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${escapeHtml(title)} — First Lady Creations</title>
<style>
  body { background:#050505; color:#e9ebf0; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; margin:0; padding:2.5rem 1.25rem; }
  main { max-width:34rem; margin:0 auto; }
  h1 { font-family: Georgia, "Times New Roman", serif; font-size:1.4rem; font-weight:400; color:#e9ebf0; margin:0 0 1rem; }
  p { line-height:1.65; color:#a7adba; }
  ul { color:#e9ebf0; line-height:1.6; padding-left:1.2rem; }
  a { color:#c9a227; }
  .card { border:1px solid #1f1d18; background:#0b0b0b; padding:1.5rem; margin-top:1.25rem; }
</style>
</head>
<body><main>${body}</main></body>
</html>`;

/** Redirect on success, a readable page on refusal. */
export const writeResponse = (
  result: WriteResult,
  options: { successLocation: string; backLocation: string; backLabel?: string }
): Response => {
  if (result.ok) {
    return new Response(null, {
      status: 303,
      headers: privateHeaders({ location: options.successLocation }),
    });
  }

  const details = result.details ?? [];
  const list =
    details.length > 0
      ? `<ul>${details.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`
      : "";
  const html = page(
    "Not saved",
    `<h1>That did not work</h1>
     <div class="card">
       <p>${escapeHtml(result.message)}</p>
       ${list}
     </div>
     <p><a href="${escapeHtml(options.backLocation)}">${escapeHtml(
       options.backLabel ?? "Go back and try again"
     )}</a></p>`
  );

  return new Response(html, {
    status: result.status,
    headers: privateHeaders({ "content-type": "text/html; charset=utf-8" }),
  });
};
