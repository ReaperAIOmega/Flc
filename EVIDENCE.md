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
| Typecheck | `npx tsc --noEmit -p tsconfig.json` | No errors in application code. Six pre-existing errors remain in the platform's own `serve.ts` (missing Bun type definitions) — known defect, not ours to fix silently. **Corrected 2026-11-28: this row said four; the real count is six. Listed individually under "Build reproducibility" below.** |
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

## Build reproducibility — 2026-11-28

Self-tested by the implementing team. A fresh install must reach the same verdict as our
locked one, whatever the tool and whatever the lockfile.

### Exact versions pinned (carets removed)

| Package | Was | Now |
| --- | --- | --- |
| `@tanstack/react-start` | `^1.158.3` | `1.168.26` |
| `@tanstack/react-router` | `^1.158.1` | `1.170.16` |
| `typescript` | `^5.9.3` | `5.9.3` |

The versions are the ones already installed and building here — no framework upgrade.
`bun.lock` was regenerated with `bun install`; only those three specifiers in its `workspaces`
block changed, every resolved package version stayed as it was, and `bun.lock` is still tracked
(`git ls-files | grep lock` → `bun.lock`). Other dependencies keep their carets; they are not
part of this defect and were left alone.

### `inputValidator` — what the pinned version actually offers

In `@tanstack/react-start` 1.168.26 `createServerFn` exposes **`validator`**, and
`inputValidator` is a deprecated alias for it: `start-client-core/dist/esm/createServerFn.d.ts`
lines 98–100 declare `validator: ValidatorFn<…>` followed by `/** @deprecated Use \`validator\`
instead. */ inputValidator: ValidatorFn<…>`, and the runtime `createServerFn.js` lines 34–35
bind both names to the same `setValidator`. So `inputValidator` does still exist at 1.168.26 —
the audit's "missing `inputValidator` and implicit `data`" pair came from a fresh resolution
picking a newer minor (the registry's latest is `@tanstack/react-start` 1.169.7) where the
deprecated alias is gone.

Rather than depend on a deprecated alias, both call sites now use the pinned version's real API:

- `src/customOrders.ts:50` — `.validator(parseCustomOrderInput)` (was `.inputValidator(…)`)
- `src/adminRequests.ts:40` — `.validator((data: unknown): { offset: number } => …)` (was `.inputValidator(…)`)

The validator functions themselves are unchanged, so the server-side validation, the field
errors and the rate limiting behave exactly as before. No `any`, no `@ts-ignore`, no widened
signature.

### Commands and results

**In-repo, locked install (this workspace):**

1. `bun install` → exit 0; lockfile specifiers updated to the pins, resolved versions unchanged.
2. `bunx tsc --noEmit` → **exit 2**, six diagnostics, all in `serve.ts` (listed below).
3. `bun run build` → **exit 0**, `✓ built in 484ms`.

**Scratch copy A — bun, frozen lockfile** (`/tmp/repro/a`, a copy of the repo without
`node_modules`, `dist` or `.git`):

1. `bun install --frozen-lockfile` → exit 0, 134 packages,
   `@tanstack/react-start@1.168.26`, `@tanstack/react-router@1.170.16`, `typescript@5.9.3`.
2. `bun run build` → exit 0.
3. `bunx tsc --noEmit` → **exit 2**, the same six `serve.ts` diagnostics, nothing in `src/`.

**Scratch copy B — npm, semver resolved, lockfile ignored** (`/tmp/repro/b`, same copy):

1. `npm install --ignore-scripts` → exit 0, 130 packages; `package-lock.json` resolves
   `@tanstack/react-start` 1.168.26, `@tanstack/react-router` 1.170.16, `typescript` 5.9.3,
   `react` 19.3.1, `vite` 8.4.0.
2. `npm run build` → exit 0, `✓ built in 527ms` / `✓ built in 251ms`.
3. `npx tsc --noEmit` → **exit 2**, byte-identical six-diagnostic output to A and to the
   in-repo run.

All three paths reach the same verdict: build passes, type check fails with exactly the six
diagnostics below, none of them in our source.

### Remaining diagnostics, individually

Identical in all three runs (in-repo, scratch A, scratch B):

1. `serve.ts(28,35)` — TS2339: Property 'dir' does not exist on type 'ImportMeta'.
2. `serve.ts(41,9)` — TS2868: Cannot find name 'Bun'. (needs Bun type definitions)
3. `serve.ts(42,3)` — TS2868: Cannot find name 'Bun'.
4. `serve.ts(46,17)` — TS7006: Parameter 'req' implicitly has an 'any' type.
5. `serve.ts(49,22)` — TS2868: Cannot find name 'Bun'.
6. `serve.ts(68,13)` — TS2868: Cannot find name 'Bun'.

**Whose code:** all six are in `serve.ts`, the platform's own Bun server entry point tracked in
this repo. They come from Bun type definitions not being installed. They are pre-existing and
outside our source — `src/` produces none.

**One ordering caveat:** on a copy that has not been built yet, `tsc` adds two more —
`serve.ts(10,21)` and `vercel-entry.ts(13,21)`, both TS2307 "Cannot find module
'./dist/server/server.js'". Both import the build output, and `dist/` is gitignored, so they
disappear once `bun run build` (or `npm run build`) has run. Build before type-checking a fresh
clone, or those two appear and are not a source defect.

### What the type check really is

- `src/` — **clean**, zero diagnostics.
- `serve.ts` — six diagnostics, pre-existing, platform file.
- `vercel-entry.ts` — clean once `dist/` exists.

The type check is **not** clean overall and is not claimed to be. What is now true is that it
is reproducible: a clean checkout with the pinned `package.json` type-checks exactly as ours
does, on bun with the lock and on npm without it.
