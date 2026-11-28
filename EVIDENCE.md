# Evidence log — First Lady Creations

Every entry records what was run, when, and what it printed. Self-tests are labelled as
self-tests: they were run by the same team that wrote the code. Independent review is
Codex's pass and is tracked separately at the bottom.

## Day 2 baseline — 2026-11-28

**Canonical commit:** `16a3ac5` (`feat/integration`, and `main` fast-forwarded to it).
**Branches:** `main` = `16a3ac5`, `feat/integration` = `16a3ac5`, `feat/frontend` = `2f30ce6`.
`feat/frontend` is Claude's scope and holds only the logo placement commit; it is already
merged into `feat/integration`, so no work is stranded on it.

### What exists at this commit

| Area | File | State |
| --- | --- | --- |
| Landing / digital card | `src/routes/index.tsx` | Logo, name, title, slogan, CTA to `/custom-order`, Instagram |
| Custom-order intake | `src/routes/custom-order.tsx`, `src/customOrders.ts` | Validated, rate-limited, consent separate, Postgres insert |
| Owner requests view | `src/routes/admin/requests.tsx`, `src/adminRequests.ts`, `src/ownerSession.server.ts`, `src/routes/api/admin/session.ts` | Passphrase auth, signed cookie, fails closed |
| Database handle | `src/db.ts` | Server-only `DATABASE_URL` access |
| Master logo | `public/logo-1.png` | SHA256 `dd233720…1abb1`, unmodified |
| Sign generator | `scripts/make-signs.mjs`, `scripts/install-deps.sh` | Programmatic QR, real logo, 300 DPI |

### Tests run (self-tested — not independent review)

| Check | Command | Result |
| --- | --- | --- |
| Typecheck | `npx tsc --noEmit -p tsconfig.json` | No errors in application code. Four pre-existing errors remain in the platform's own `serve.ts` (missing Bun type definitions) — known defect, not ours to fix silently. |
| Production build | `bun run build` | Passes, `✓ built in 397ms`. |
| QR decode | `jsqr` over each finished sign PNG | All three decode to `https://a48e15d52889a5800539b3a8f24b0732.cto.site` |
| Admin fails closed | GET `/admin/requests` with no `OWNER_PASSCODE` | Renders "not configured yet", no passphrase field, `noindex`. No request data reachable. |
| Data at rest | row count on both tables | `custom_order_requests` = 0, `custom_order_rate_limits` = 0 |
| Logo integrity | `sha256sum public/logo-1.png` | `dd233720e58e1656…` — matches the owner's supplied hash |
| Draft reachable | HTTP GET working site | 200 |
| Live site untouched | HTTP GET live site | 200, still the pre-logo page — nothing published |

### Not tested, and not claimed

- **No phone scan.** A machine decode proves the code is valid, not that a specific camera
  app will read it off a printed sheet. The owner must scan on iPhone and Android.
- **No independent review.** Every row above is the implementing team testing its own work.
- **No live payment test.** Stripe onboarding is incomplete; no payment code is exercised.

### Known gaps

1. `OWNER_PASSCODE` is **missing**. The owner must save it in Settings → Secrets. The value
   is never read, printed or exported by the team.
2. No GitHub write credential, so nothing has been pushed. The export ZIP is the transport.
3. Portfolio is empty by design — no confirmed photography, names or prices exist yet.
4. Print files are unreleased until the destination is verified and publication is authorised.

## Independent review backlog (for Codex)

- Authorization on every admin/data operation: `/admin/requests` read path and
  `/api/admin/session` sign-in path.
- Session cookie: signing, expiry, SameSite, tamper rejection.
- Rate limiting: per-endpoint thresholds, hashed-IP storage, behaviour under burst.
- Consent separation: marketing consent cannot be implied by submitting a request.
- Customer data isolation: no request row readable without an authenticated owner session.
- Intake validation: server-side rejection paths, oversized payloads, injection attempts.

## P0 form fix and audit response — 2026-11-29

Self-tested by the implementing team, not independently reviewed. Two fix commits on
`feat/integration`, then this evidence commit (a commit cannot contain its own hash):

| Commit | Subject |
| --- | --- |
| `dde2c8d` | fix(P0): the custom-order form posts to a server route, never a GET |
| `5dfa8a7` | fix(audit): close the six independent-audit findings |

### P0 checks — `bun run scripts/p0-checks.ts` (20 of 20 passed, against the working site)

1. `/custom-order` renders one form with `method="post"` and `action="/api/custom-order"`; no
   `method="get"` anywhere in the HTML; the page URL carries no query string.
2. An empty POST is answered with a 400 refusal page (`Your request was not sent`) — no
   redirect, no `Location`, no query string — and stores nothing.
3. A filled POST is accepted (200, `Request received`) and only after the row exists
   (`custom_order_requests` count 1 for that address).
4. Marketing consent stays a separate unticked checkbox: a submission without it is still
   created and stored with `marketing_consent = false`; a ticked one stores `true`.
5. An invalid email is refused server-side (400, names Email) with nothing stored; the sixth
   rapid submission from one address is refused with "Too many requests".
6. A GET on the action route answers 405 and creates no record.
7. Test rows are removed again at the end.

Also in a real browser at 320 px: the landing CTA opens `/custom-order`, the form fits with no
horizontal overflow and every field is usable; a submit sent before hydration fell back to the
POST — address bar `/api/custom-order` with no query string, and the "Request received" page.

### Audit checks — `bun run scripts/audit-checks.ts` (25 of 25 passed)

1. A spoofed changing first `x-forwarded-for` entry no longer resets the key (sixth request
   400); with a unique address per request the global intake cap refuses at attempt 61 of 60.
2. No log call passes the raw error object (source check across the three server modules).
3. `/admin/requests` returns `cache-control: private, no-store` and `pragma: no-cache`; `/` and
   `/custom-order` carry neither.
4. `POST /api/admin/logout` → 303 to `/admin/requests` with `flc_owner_session=;` plus the same
   `Path`, `HttpOnly`, `SameSite=Strict`, `Secure` and `Max-Age=0`, and `no-store`; `GET` → 405
   with no `set-cookie`.
5. Session token, with a synthetic secret set only inside the test process: valid accepted;
   wrong secret, expired, missing, empty, appended `.extra`, padded signature and non-numeric
   expiry all rejected; the value is `<digits>.<43 base64url chars>`; the cookie carries
   `Secure`, `HttpOnly`, `SameSite=Strict`.
6. `listRequests` refuses without a verified owner session and its query carries its own
   `limit`/`offset` (default 50, hard maximum 200); with no session the page renders no request
   data.

### Typecheck and build

- `bunx tsc --noEmit` → exit 2, six errors, **all six in the platform's own `serve.ts`** (missing
  Bun type definitions). Application code: no errors.
- `bun run build` → exit 0, `✓ built in 349ms`.

### Not tested, and not claimed

- `OWNER_PASSCODE` is still unset, so the sign-in flow, the signed-in page (pagination controls,
  Sign out button) and the bounded list at runtime were **not** exercised over HTTP. The page
  correctly fails closed. The token format was tested in-process with a synthetic secret; the
  list's authorisation and bounds were checked in source and by the page rendering no data.
- The login attempt global cap shares the same code path as the intake cap but was not
  exercised over HTTP, for the same reason.
- The post-hydration in-place submit was not separately re-tested in a browser; its handler is
  unchanged and both entry points call the same write path.
- Rate-limit counter rows were cleared between checks (transient counters, no customer data).
  All test rows were deleted; `custom_order_requests` is back to 0 rows.
- No secret was read, printed or committed; nothing was published.
