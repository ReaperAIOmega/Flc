# AGENTS.md — First Lady Creations

Read this before touching anything. It is binding on every agent working in this repository, human or automated.

## What this repo is
The First Lady Creations site: a mobile-first branded landing page, a custom-order intake, an owner-only administration area, and public collection pages. TanStack Start + React 19 + Vite + Tailwind 4, on Postgres via `@neondatabase/serverless`.

Production deadline 18 December 2026. Public launch: Winter Wonderland Craft & Vendor Market, Peachtree Mall, 19–20 December 2026.

## Non-negotiables

**The logo.** `public/logo-1.png` is the owner's approved master artwork. Its bytes are fixed: SHA256 `DD233720E58E16569A2512F1E30A7AF8369FEEC0F6C94B94C9FA454C16A1ABB1`. Never redraw, regenerate, recolour, crop, recompress or substitute it. Never generate an image of a crown and present it as the logo. Check the hash after any change that touches `public/`.

**Brand.** Black ground, metallic gold, crystal silver. Ornate, dimensional, luxurious. No generic serif substitutions, plain borders, basic crowns or minimalist corporate templates. Business name and tagline are screen-reader text only — not visible under the logo.

**Nothing is invented.** No placeholder products, no stock photography passed off as the owner's work, no invented names or prices, no fabricated testimonials. Empty states are honest and say so. If product data does not exist, the page shows an empty state.

**Nothing is published without the owner's explicit go-ahead.** Do not run `publish.sh`, do not call publishing tools, do not point DNS anywhere.

**No new recurring costs.** No new subscriptions, no paid services, no new SaaS. If a task genuinely needs one, stop and report it — do not sign up for anything.

**No secrets in the repo or in logs.** Never print, log, commit or paste the value of `OWNER_PASSCODE`, `DATABASE_URL`, or any `STORAGE_*` credential. Check one is present with `[ -n "$VAR" ] && echo set`.

## Branches and history
- `main` and `feat/integration` are kept level and both are pushed to `origin`.
- `feat/frontend` was the logo-placement branch; treat it as history.
- Never force-push. Never rewrite published history. Never delete a branch that has been pushed.
- Work on a feature branch, then fast-forward `main`.

## Evidence, not claims

Current execution records are linked in HANDOFF.md. Use package-lock.json with npm ci (Node 24.15+); Bun remains the production runtime. Do not create a second independent dependency lock. Run build before typecheck and the built-handler fixture tests. Use FLC_LOCAL_PREVIEW=1 for direct localhost Vite development; the existing CTO TLS proxy retains HMR port 443 by default.

The expanded operator execution order requires reviewed pull requests. Keep work on isolated review branches and keep production on HOLD until acceptance; do not advance main merely because a feature is implemented. Never run legacy mutating integration checks against business data: they require an explicitly disposable database and target.
`EVIDENCE.md` records what was run, what it printed, and what was **not** tested. Every claim of "works" in a report must point at a command and its output. If something was verified only by reading server-rendered HTML, say exactly that. If a phone or browser was never opened, say that too.

Delete every test row and test object you create. Leave `custom_order_requests`, `custom_order_rate_limits`, `owner_passcode_attempts` and any product tables at their real counts, and state the counts in your report.

## Security rules that already hold — do not regress them
- The intake is a real POST to `/api/custom-order`. Customer details must never appear in a URL.
- Private responses carry `private, no-store`.
- The owner session is an httpOnly, Secure, SameSite=Strict cookie with a 12-hour expiry; the passphrase is compared constant-time.
- Sign-in is limited to 5 attempts per 15 minutes across all addresses, checked before the per-address bucket. Do not raise this ceiling to make a test easier — wait out the window instead.
- Sign-out is POST-only; a GET returns 405.
- Owner queries re-check the session at the query boundary.

## Working with the owner
The owner is Porscha Nicole, Founder & Creative Director. She is not a developer. Anything she must do herself (scan a QR code, upload photography, complete Stripe onboarding) belongs in the report as one plain sentence, not buried in a list of technical steps.
