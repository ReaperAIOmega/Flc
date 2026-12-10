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

## Release gates 9 and 11 — measured in the deployed environment — 2026-11-30

Both gates were measured against the working deployment
(`…-dev.cto.site`, the platform's own proxy in front of this app), against the one shared
database. **No source change was needed:** gate 9 came back safe, so nothing was altered.
The code measured is `47fbf0b`; this entry is its own commit on `feat/integration`, with
`main` fast-forwarded to it.

### Gate 9 — what the platform's proxy does with `x-forwarded-for`

**Verdict: per-key rate limiting is not spoofable in production.** The platform's proxy
**replaces** `x-forwarded-for` with a single hop of its own choosing. A client-supplied
value never reaches the limiter, so no mitigation was applied and no code changed.

How it was measured. Each probe is a real POST to `/api/custom-order` with unmistakably
test data (`TEST — delete me`, `…@example.invalid`); the rate-limit table stores the SHA-256
of the key, so the stored hash is compared with the hash of the forged value computed the
same way (`sha256(value)` hex, the same expression `clientAddressKey` uses).

Pre-computed hashes used for comparison:

- `sha256("203.0.113.9")` = `d861b7e91033ebc1c1e8e7af3929010158b3241b54ca87ef73e79c32f26400ec`
- `sha256("198.51.100.7")` = `e183220b699c10a83ca7be3433d228ed0860a5ecf9480f83e9655f16bad58908`
- `sha256("203.0.113.9, 198.51.100.7")` = `f839dbe971f87e51b5b2b41cdd28c16b0eaeddb6fe26d544c10843324838d874`
- `sha256("unknown")` = `b23a6a8439c0dde5515893e7c90c1e3233b8616e634470f20dc4928bcf3609bc`

| Probe | Header sent | HTTP | Newest key row in `custom_order_rate_limits` | Matches the forged value? |
| --- | --- | --- | --- | --- |
| 1 | `X-Forwarded-For: 203.0.113.9` | 200 | `6d2dcbba1c9cdba9e70c043097dc0f1554b2ab06b7b19b7f0c5abaa3ea67e0a4` | **No** |
| 2 | none | 200 | `6d2dcbba…67e0a4` | n/a — same key as probe 1 |
| 3 | `X-Forwarded-For: 203.0.113.9, 198.51.100.7` | 200 | `6d2dcbba…67e0a4` | **No** |

All three probes produced the **identical** key, and the forged values appear in none of
them. The single-hop probe and the no-header probe agreeing means the key does not depend
on the header at all; the two-hop probe agreeing means neither hop wins, because neither
arrives.

To record *what the key did resolve to*, a temporary read-only route
(`/api/gate9-diag`, GET, returning only hop counts and the resolved key — never a raw
address) was added to the working site, called, and then deleted before this commit. It
reported, for a request carrying a forged two-hop chain:

```
{"seen":{"x-forwarded-for":"hops=1 forged_present=false","x-real-ip":null,
 "cf-connecting-ip":null,"forwarded":null,"x-vercel-forwarded-for":null,
 "true-client-ip":null},
 "resolvedKey":"036ab51f1ab3310cb3f03818971684a736c4373cfe3b5d702d17b45cb7c121ac"}
```

One hop, and the forged value is gone: **the proxy replaces the header, it does not append
to it**, and no other client-address header is offered. `git status` after deletion showed
the route file gone and `src/routeTree.gen.ts` unchanged.

What the key resolved to, honestly: the platform's own view of the client, not ours. It is
not `sha256` of this machine's public egress address as seen by an outside service
(`6517b148…8d52c5`), and five requests from this machine produced **two** distinct keys
(`6d2dcbba…` and `036ab51f…`) — consistent with this host egressing from more than one
address. That difference cannot be attributed to the platform from here, so it is recorded
rather than concluded: per-key buckets may be looser than one-per-customer, which is exactly
why the global cap (`60` per hour, `global:all-intake`) stays in place as a real bound and
not merely a fallback. Nothing about that is a spoofing risk.

### Gate 11 — a valid submission, end to end

Submitted through the real deployed form (`/custom-order`) in a browser, JavaScript on, so
the hydrated path (`submitCustomOrder` → `createCustomOrderFromRequest`) is the one
exercised. Fields: name `TEST — delete me`, email `gate11-e2e@example.invalid`, phone blank,
details `TEST DATA — end-to-end gate 11 check, delete me. Not a real customer.`, occasion
`TEST — delete me`, needed by `2027-06-01`. **Marketing consent left unticked.**

The confirmation the customer sees, read from the page after submit:

```
REQUEST RECEIVED
Thank you — your custom-order request has been saved. We will be in touch by email within
a few days to talk through the details.
```

The stored row (read back from `custom_order_requests`):

```
id 5050402c-4720-4d36-af17-9fb280c0ccb9
name TEST — delete me | email gate11-e2e@example.invalid | phone null
details TEST DATA — end-to-end gate 11 check, delete me. Not a real customer.
occasion TEST — delete me | needed_by 2027-06-01
marketing_consent false | marketing_consent_at null
```

Visible to the owner-side query — the same `select` and formatting `listRequests` uses,
invoked directly because `OWNER_PASSCODE` is unset (so `listRequests` refuses by design):

```
name TEST — delete me | needed_by "Jun 01, 2027" | received "Nov 30, 2026 at 02:25 AM"
marketing_consent false | consent_at null        total 1
```

The owner page itself, with the passphrase unset, fails closed as intended: *"This page is
not configured yet — No owner passphrase has been set for this site, so the requests page
stays closed."* The signed-in view is therefore still unproven and still blocked on the
`OWNER_PASSCODE` secret.

**Cleanup, counted.** Before any probe: `custom_order_requests` 0 rows, rate-limit table 2
rows (leftovers from an earlier session, which the app's own two-day cleanup removed during
probe 1). After the three gate-9 probes and the gate-11 submission: 4 request rows and 8
rate-limit rows. Deleted by primary key, plus every rate-limit row created by these tests:
`deleted requests: 4`, `deleted rate-limit rows: 8`, `after: {"req":0,"rl":0}`, and a
follow-up count of test addresses left `0`. **No synthetic row remains.**

### Type check at this commit

`bunx tsc --noEmit -p tsconfig.json` → the same six diagnostics, all in the platform's own
`serve.ts`, none in `src/`:

1. `serve.ts(28,35)` — TS2339: Property 'dir' does not exist on type 'ImportMeta'.
2. `serve.ts(41,9)` — TS2868: Cannot find name 'Bun'.
3. `serve.ts(42,3)` — TS2868: Cannot find name 'Bun'.
4. `serve.ts(46,17)` — TS7006: Parameter 'req' implicitly has an 'any' type.
5. `serve.ts(49,22)` — TS2868: Cannot find name 'Bun'.
6. `serve.ts(68,13)` — TS2868: Cannot find name 'Bun'.

### Not tested, and why

- The signed-in owner view over HTTP: `OWNER_PASSCODE` is unset, so it cannot be opened.
  Only the direct owner query above was proven.
- The live site (`…cto.site`, published) was not exercised: these gates are about the
  deployed platform and its proxy, which the working deployment already is, and nothing was
  published.
- Behaviour from a second real client address: this machine has no second egress to test
  from, so per-customer bucket stability is recorded as an open question, not a result.
- A forged `x-forwarded-for` on the *published* host: same platform proxy, but not measured
  separately, since publishing was out of scope for this task.

## Login attempt limit — the global counter is now the real bound — 2026-11-30

**What changed.** `src/ownerSession.server.ts`: `GLOBAL_ATTEMPT_MAX` 30 → **5** per 15-minute window,
and the global check is evaluated first. The per-address check (`ATTEMPT_MAX` 5) is unchanged and now
second, as a secondary bound. The global row is still written on every attempt and counted across all
addresses, so a client that rotates its address no longer gets a fresh allowance with each one: the
ceiling is 5 attempts per 15 minutes (~20 an hour) whatever address is used, down from 30 per 15 minutes
(~120 an hour). Because the global ceiling now equals the per-address one, the global counter is never
the looser of the two — an address change cannot buy anything.

**Before** — `bun run check:attempt-limit`, run against the working site with the old constants:

```
cleared 0 attempt row(s) already inside the window
  wrong #1: invalid
  wrong #2: invalid
  wrong #3: invalid
  wrong #4: invalid
  wrong #5: invalid
  wrong #6: invalid
  correct #7: signed in
global attempts recorded in the window: 7
FAIL  the correct passphrase after 6 wrong ones
removed 14 attempt row(s) created by this check
exit=1
```

**After** — the same command, new constants, no other change:

```
cleared 0 attempt row(s) already inside the window
  wrong #1: invalid
  wrong #2: invalid
  wrong #3: invalid
  wrong #4: invalid
  wrong #5: invalid
  wrong #6: rate
  correct #7: rate
global attempts recorded in the window: 7
PASS  the correct passphrase after 6 wrong ones
  correct on a clean window: signed in
PASS  the correct passphrase on a clean window
removed 2 attempt row(s) created by this check
exit=0
```

Note that the sixth attempt is already refused: the check blocks once the window count exceeds 5. This
was measured over HTTP on the working deployment, through the platform's own proxy, so the address
hashes are the ones the app really sees.

**Test added.** `scripts/attempt-limit-check.ts`, run as `bun run check:attempt-limit`. It POSTs the real
form endpoint `/api/admin/session` six times with wrong passphrases and then once with the correct one,
and asserts the correct one is refused (`?error=rate`, no `flc_owner_session` cookie). It also asserts
the correct passphrase on an empty window still signs in, so the limit cannot lock the owner out of her
own page. It reads `OWNER_PASSCODE` from the environment and never prints it, and removes the rows it
creates. Exit code 0 means both assertions passed.

**Cleanup, counted.** Every attempt row created by these runs was deleted; `select count(*) from
owner_passcode_attempts` → `0`. No request row was created, read or changed.

**Type check.** `bunx tsc --noEmit -p tsconfig.json` → the same six diagnostics, all in the platform's
own `serve.ts`, none in `src/` or `scripts/`.

**Open, recorded rather than solved.** A blocked attempt is still recorded before the check, so a client
that keeps hammering keeps the window full and the owner stays locked out while it continues; and the
ceiling applies to the owner too — five mistypes means waiting out the window. Both are the deliberate
cost of a global cap and were left as they are.

## Owner view proven over HTTP on the deployed build — 2026-11-30

Until now the signed-in requests view had only been exercised in-process. This run measured it against
the deployed working site (`…-dev.cto.site`) with `curl`, so every request went through the platform's
own proxy and the real server code. `OWNER_PASSCODE` was read from the environment and passed only via
`--data-urlencode`; it was never echoed, logged or written to a file. Every response body, header and
cookie value in the transcript below is either a status, a redirect target, a cookie attribute or
redacted.

**Rows created for the test.** 55 rows in `custom_order_requests` labelled `HTTP-PROOF test row NN`
(`http-proof-NN@example.invalid`), inserted through the same Neon client the app uses, so that page 1
(50 rows) and page 2 (5 rows) both exist. No customer row existed before, and none was touched.

**Commands and output.**

```
$ curl -sS --compressed -o a.html -w 'http_status=%{http_code}\n' <BASE>/admin/requests
http_status=200
prompt_shown=1            # "Owner passphrase" form present, no rows

$ curl -sS --compressed -o /dev/null -D b.hdr -c cookies.txt -b cookies.txt \
    --data-urlencode "passphrase=${OWNER_PASSCODE}" <BASE>/api/admin/session
http_status=303
location=/admin/requests
set_cookie=flc_owner_session=<value redacted>; Path=/; HttpOnly; SameSite=Strict; Max-Age=43200; Secure

$ curl -sS --compressed -o c.html -b cookies.txt <BASE>/admin/requests
http_status=200
range=1–50 of 55
row_names=50 distinct
first_row=HTTP-PROOF test row 01
last_row=HTTP-PROOF test row 50
older_link=href="/admin/requests?offset=50"
sign_out_form=action="/api/admin/logout"
consent_given=16
consent_none=34
prompt_shown=0

$ curl -sS --compressed -o d.html -b cookies.txt <BASE>/admin/requests?offset=50
http_status=200
range=51–55 of 55
row_names=HTTP-PROOF test row 51 … row 55
newer_link=href="/admin/requests?offset=0"

$ curl -sS --compressed -o /dev/null -D e.hdr -b cookies.txt -c cookies.txt -X POST <BASE>/api/admin/logout
http_status=303
location=/admin/requests
set_cookie=flc_owner_session=<value redacted>; Path=/; HttpOnly; SameSite=Strict; Max-Age=0; Secure

$ curl -sS --compressed -o e2.html -b cookies.txt <BASE>/admin/requests
http_status=200
prompt_shown=1            # the passphrase form is back
test_rows=0               # no request data in the signed-out response

$ curl -sS --compressed -o /dev/null -w '%{http_code}' <BASE>/api/admin/logout
http_status=405           # a GET never signs the owner out
```

`grep` reported "binary file matches" on these pages: the server-rendered document contains a few NUL
bytes, so the greps above use `-a` and strip React's `<!-- -->` text separators before matching. The
counts themselves are unaffected.

**The attempt ceiling over real HTTP.** With the counter cleared, six wrong passphrases were posted to
`/api/admin/session`, then the correct one:

```
wrong attempt 1 -> http 303 location /admin/requests?error=invalid
wrong attempt 2 -> http 303 location /admin/requests?error=invalid
wrong attempt 3 -> http 303 location /admin/requests?error=invalid
wrong attempt 4 -> http 303 location /admin/requests?error=invalid
wrong attempt 5 -> http 303 location /admin/requests?error=invalid
wrong attempt 6 -> http 303 location /admin/requests?error=rate
correct passphrase (7th) -> http 303 location /admin/requests?error=rate set_cookie_headers=0
```

So five attempts are accepted and the sixth is refused before the passphrase is compared — including
when the passphrase typed is the right one, and no session cookie is issued. This is the global bound
measured against the deployed build, not a unit test of it.

**Cleanup, counted.** All 55 test rows and every attempt row this run created were deleted, and a
sign-in was re-run afterwards to prove the window was clear:

```
$ bun run <db helper> clear-requests && … clear-attempts && … count
custom_order_requests=0 owner_passcode_attempts=0 custom_order_rate_limits=0
$ curl … --data-urlencode "passphrase=${OWNER_PASSCODE}" …/api/admin/session
http=303  location: /admin/requests  set-cookie: flc_owner_session=<redacted>; … Max-Age=43200
```

**Not tested, stated plainly.** The page was read as server-rendered HTML, not in a browser: layout,
styling, the keyboard flow and the `Link` navigation were not visually checked, and no real iPhone or
Android has opened it (that remains an owner-side gate). The new pagination and sign-out were exercised
with `offset=0` and `offset=50` only.

## Product manager — 2026-11-30 (`feat/integration`)

**Built.** Owner-only product manager behind the existing passphrase session (no second login):
`/admin/products` (list), `/admin/products/new`, `/admin/products/:id/edit`, all writing through one
server route `POST /api/admin/products` with an `intent` field (`create` / `save` / `delete` /
`remove-photo`). Public `/collections` and `/collections/:slug` with honest empty states at 200, and a
landing-page link to `/collections` that appears only once something is published. Photos live in the
existing private bucket and are served back through `GET /api/product-photo/:photoId`, so the bucket
key never reaches the browser. New tables `products`, `product_photos` and
`product_write_rate_limits`, created by `ensureProductSchema()` through `src/db.ts`. No seed rows.

**Package added (unavoidable):** `@aws-sdk/client-s3@3.1170.0` exactly — the bucket is S3-compatible
and hand-rolling SigV4 was the riskier option. No paid services, no subscriptions.

**Decisions worth knowing.** `products` carries one column beyond the spec's list, `currency text not
null default 'USD'`, because the spec asks for a currency the owner sets per product. Prices are stored
in cents and rendered with `Intl.NumberFormat`, so `185` typed in shows as `$185.00`. A slug is
generated from the name at create time (numeric suffix on collision) and kept on rename so public links
do not break. `/api/admin/session` now honours an optional hidden `next` field (plain same-site path
only) so signing in from the product pages returns there instead of to the requests page. Uploads and
writes are limited per address (60 an hour) and overall (300 an hour) the same way the intake is.

**What was run, and what it printed.** Against the working site
(`https://a48e15d52889a5800539b3a8f24b0732-dev.cto.site`) with a generated 60x75 PNG:

```
GET  /collections                  -> 200, "New pieces are on their way", no piece listed
GET  /                             -> "View the Collections" count 0
POST /api/admin/session (passphrase + next=/admin/products)
                                   -> 303 location: /admin/products, flc_owner_session=<redacted>,
                                      cache-control: private, no-store
GET  /admin/products (cookie)      -> "No pieces yet"
POST /api/admin/products (intent=create, price 185.00, Heritage, published, event stock, stock 3,
     one photo)                    -> 303 /admin/products?ok=created
     rows: products 1, product_photos 1, slug "test-piece-qa", price_cents 18500,
           storage_key products/<id>/<uuid>.png, alt_text = the piece's name
GET  /collections                  -> 200, piece listed with /api/product-photo/<photo id>
GET  /api/product-photo/<id>       -> 200, image/png, 151 bytes, sha256 identical to the file sent
GET  /collections/test-piece-qa    -> 200, $185.00, Heritage, "Request a Custom Piece"
GET  /                             -> "View the Collections" count 1
POST intent=save, price 199.50     -> 303 /admin/products/<id>/edit?ok=saved; detail page now $199.50
POST intent=save, no published     -> 303; /collections 200 + empty state, piece gone;
                                      /collections/test-piece-qa 200 + empty state; landing link 0;
                                      /api/product-photo/<id> 404 to the public
POST intent=delete, no cookie      -> 303 /admin/products?error=signin
GET  /admin/products (cookie)      -> 200, cache-control: private, no-store
POST intent=create, photos=@not-an-image.txt (sent as image/png) -> 400
     "is not a JPEG, PNG or WebP image. Please choose a JPEG, PNG or WebP photo."; products still 1
POST intent=delete                 -> 303 /admin/products?ok=deleted; /collections 200 + empty state;
                                      /api/product-photo/<id> 404; products 0, product_photos 0
```

A second run created a two-photo piece ("Edit Page Check", price 45) and read the pages back:
`/admin/products/<id>/edit` -> 200 with the name in the form, both photo thumbnails, "Save changes" and
"Delete permanently"; `/admin/products` -> 200 with the row, `$45.00` and the "Unpublished" badge. It
was deleted the same way, and the bucket was listed:

```
objects under products/ = 0    stored object still there = no    products 0, product_photos 0
```

Typecheck `npx tsc --noEmit -p tsconfig.json`: the same six pre-existing `serve.ts` diagnostics and
nothing in application code. Production build `bun run build`: passes, `built in 556ms`.

**Not tested, stated plainly.** The owner pages were read as server-rendered HTML, not in a browser:
layout, the file-picker flow, keyboard order and hydration of the forms were not visually checked, and
no phone has opened them. The write rate limit is wired like the intake but was not load-tested — no
run pushed it over its ceiling. Nothing is published, so none of this is on the live site yet.

## Mailing list ("Join the list") — 2026-11-30

**Self-tested by the engineer who wrote it; not independent review.** Branch `feat/integration`.

**What exists.** A short "Join the list" form on the landing page (`src/routes/index.tsx`) that asks
for an email and an **unticked, optional** consent box. Two entry points, one write path: the
hydrated form calls `submitLead` (`src/leads.ts` → `src/leads.server.ts`), and the plain
`method="post" action="/api/join-list"` form calls the same `createLead` in
`src/routes/api/join-list.ts`. Nothing the visitor types is ever put in a URL, a redirect or a log
line; the no-JavaScript answer is rendered straight back as HTML with `cache-control: no-store`.
New tables `mailing_list_leads` (email, marketing_consent, marketing_consent_at, created_at) and
`mailing_list_rate_limits`, created by `ensureLeadSchema()`. `/admin/leads` shows the captured
addresses, when each joined and the consent badge, newest first, 50 a page, behind the **same**
`OWNER_PASSCODE` session as `/admin/requests` (the sign-in form posts `next=/admin/leads`).
Every answer from that page is `private, no-store` + `noindex`, including "not configured", and the
session is re-checked at the query boundary. Sending nothing: there is no mailer, no inbox.

**Decisions worth knowing.** Rate limiting is the intake's shape: 5 joins per address per hour and
60 per hour overall, both counted before the insert. An address already on the list is not added
twice — a case-insensitive unique index on `lower(email)` backs a read-then-update, so a later tick
records consent that was not given before and never clears consent already given. Consent is
optional: the address is stored either way, with `marketing_consent_at` stamped only when ticked.

**What was run, and what it printed.** Against the working site
(`https://a48e15d52889a5800539b3a8f24b0732-dev.cto.site`):

```
GET  /                             -> form present: method="post" action="/api/join-list",
                                      name="email", name="marketingConsent" type="checkbox",
                                      no checked attribute (unticked)
POST /api/join-list  (no consent)  -> 200 "You are on the list"
POST /api/join-list  (consent=on)  -> 200; row stored lowercased
     rows: lead-test-a@example.com  consent false  consent_at null
           lead-test-b@example.com  consent true   consent_at stamped
POST /api/join-list  email=not-an-email -> 400, no row written
GET  /api/join-list                -> 405, "Nothing here", allow: POST
browser (hydrated form, real key events): type email, tick box, click "Join the list"
                                   -> confirmation in place, URL still "/" (no query string),
                                      row lead-test-c@example.com consent true
GET  /admin/leads (no cookie)      -> 200, "Private page for Porscha Nicole", passphrase field,
                                      cache-control: private, no-store, pragma: no-cache
POST /api/admin/session (passphrase + next=/admin/leads) -> 303
GET  /admin/leads (cookie)         -> 200, "3 addresses", all three emails, 2 "Consent given",
                                      1 "No marketing consent", private, no-store
GET  /admin/requests (same cookie) -> 200, unchanged, now links "Mailing list"
rate ceiling: 8 POSTs from this address -> 6th counted in one bucket refused:
     "Too many sign-ups from this connection. Please try again in an hour." (400)
```

**Cleanup, and the state left behind.** Every test row was deleted:
`mailing_list_leads` 0, `mailing_list_rate_limits` 0, `custom_order_requests` 0, `products` 0.
`npx tsc --noEmit -p tsconfig.json`: the same six pre-existing `serve.ts` diagnostics and nothing in
application code. `bun run build`: passes, `✓ built in 970ms`.

**Not tested, stated plainly.** The owner page was read as server-rendered HTML, not in a browser:
its layout, keyboard order and phone behaviour are unchecked. The per-address bucket is keyed on the
address the platform proxy reports, which rotates between some requests here, so the demonstrable
ceiling in that run was the per-address one; the 60-an-hour overall counter was not driven to its
limit. No real person has joined the list, nothing was emailed, and none of this is published.

## ROSv4 issue #1 review branch

Baseline `792c32b765077a8c86c3aa2f1f182861c2374c82` on `main`, level with `feat/integration`. Existing TanStack Start application and owner session reused. Public release HOLD.

| Check | Command or scope | Observed result |
| --- | --- | --- |
| Dependencies | `bun install --frozen-lockfile` | Lockfile restored |
| Lint, build, type check | `bun run lint`, `bun run build`, `bun run typecheck` | Successful |
| Automated tests | `bun test` after build | 3 test cases in one file, 65 assertions, zero failures |
| Built storefront browser checks | Headless Chromium, Playwright and axe-core, 1440×1000 and 390×844 | 12 routes per viewport returned 200, rendered their headings, had zero horizontal overflow and zero axe violations. Keyboard skip link, shop navigation, and submit/clear filters passed on both. |
| Asset integrity | `sha256sum public/logo-1.png` | `dd233720e58e16569a2512f1e30a7af8369feec0f6c94b94c9fa454c16a1abb1` |
| Catalog traceability | Repository tree and branch history, releases, workspace, Drive metadata search, and ledger assertion | 34 expected source names accounted for as missing, zero imports |

The automated tests used the built request handler, ephemeral Postgres via PGlite, and mocked Stripe HTTP transport. They exercised owner sign-in and cookie attributes, guest and cross-site restrictions, custom-order intake and status export, SKU promotion and collision rejection, image provenance and visibility, pricing, online stock boundaries, sandbox configuration rejection of live keys, signed webhook validation, duplicate delivery and test-order status. The in-memory DB was closed and discarded. Zero external fixture rows or storage objects were created. Live row counts were inaccessible and no live database was connected.

Phone hardware, screen readers, configured object storage, payment in a real Stripe sandbox and genuine Stripe-to-server webhook delivery were not tested. No deployment command or production migration ran. See [Catalog and release blockers](CATALOG.md).

## Independent combined review — December 10, 2026

Baseline: main/feat/integration 792c32b765077a8c86c3aa2f1f182861c2374c82. Initial connector inspection returned three branches and no issues/PRs. After the client date advanced to December 10, a fresh fetch discovered codex/flc-issue-1 at 82e9792 and draft PR #2 / issue #1. That exact implementation was merged on the isolated codex/production-hardening-20261130 branch; neither shared branch was advanced. Repository permissions returned admin/maintain/pull/push/triage true. No direct CTO.new conversation occurred.

Security remediation: react-start 1.168.26 was affected by critical GHSA-qx66-fv34-fjm8, confirmed against the TanStack maintainer advisory. Pinned react-start 1.168.60 and matching router 1.170.41; resolved start-server-core 1.169.39. Added exact-origin checks to native owner POSTs, streamed form bounds, safe static paths, uncacheable photo delivery with storage outage handling, CSV formula neutralization/consent-bearing page exports, permanent /connect and configured QR target. Retained PR #2's gated owner-only sandbox. No live payments were enabled.

Environment: Windows workspace, Node 24.15.0, npm 11.12.1, Bun 1.4.5 runtime. Bun install --frozen-lockfile failed with EBADF temporary-directory errors; Bun 1.3.14's installer crashed. Those are failures, not successful frozen installs. Adopted one package-lock.json/npm ci install path, retained Bun serving, and updated build/publish install helpers. Initial npm install resolved Vite 8.4.0 within the existing range. No competing app/framework/hosting was created.

Commands and observed results after integrating PR #2 and security fixes:

```
npm ci --cache ../npm-cache
  added 248 packages; audited 255 packages; found 0 vulnerabilities; exit 0
npm run build
  client and SSR builds pass; build_exit=0
npm run typecheck
  exit 0, no diagnostics (original six serve.ts diagnostics fixed by runtime types)
npm run lint
  exit 0, no findings
npm run test:security
  10 tests, 10 pass, 0 fail
bun test tests/storefront.test.ts   # Bun 1.4.5, after build
  3 pass, 0 fail, 74 expect() calls
npm audit
  found 0 vulnerabilities
Get-FileHash public/logo-1.png -Algorithm SHA256
  DD233720E58E16569A2512F1E30A7AF8369FEEC0F6C94B94C9FA454C16A1ABB1
```

The combined lint dependencies initially added eight moderate findings; upgrading eslint to 10.16.0 and typescript-eslint to 8.75.0 cleared them. The first combined fixture run failed on a five-second setup timeout; a later run failed on the five-second integration-test timeout. Setup/test ceilings are now 30/60 seconds; the final Bun 1.4.5 run passed in 11.95 seconds (integration 2965ms). A supplementary Bun 1.3.14 run also passed 3/74 but printed a Windows home-directory EPERM diagnostic; it is not the CI runtime. No failing result is represented as a pass.

Security tests exercise foreign and sibling origin denial, null/missing provenance, configured proxy origins, native multipart/urlencoded parsing, oversized streams despite omitted/false Content-Length, cancellation, CSV formulas/quotes, encoded/static path traversal, signed-session mutation/expiry/rotation and required HTTPS QR target. Fixture tests use an in-memory PGlite database via mocked Neon transport and a mocked Stripe transport, exercising the built request handler. New integration assertions include foreign-origin login/product/operations/logout refusal, oversized product-form refusal, /connect and paginated inquiry CSV consent fields. This is NOT real Stripe E2E testing.

Browser: CUA in-app browser on local Vite at http://127.0.0.1:3011. Visually inspected desktop homepage and 320x760 mobile homepage/custom-order/cart; checked unconfigured owner operations renders closed. The first direct-local preview showed HMR failures due the existing forced TLS 443 setting and cart stayed loading. Added FLC_LOCAL_PREVIEW=1 to use local HMR; after reload/navigation the cart rendered “Your cart is empty” with customer payments disabled. Original browser log entries remained in history; no fresh errors were returned in the last inspected entries. Measured all ten header/footer navigation targets: width >=44 and height 44 CSS pixels after the fix; document width 305 versus viewport 320, no horizontal overflow on that page. At 320px the nav wraps, intentionally retaining target size. This was a desktop browser viewport, NOT a physical phone. No authenticated owner visual flow or upload picker was tested against real infrastructure. No full combined axe/performance/broken-link run is claimed; prior PR #2 browser evidence above belongs to its author and earlier commit.

Limited secret-pattern scan of tracked TS/TSX/JSON/Markdown for common live keys/private keys returned no matches (git grep quiet exit 1); tracked .env/key-file list was empty. This is not a comprehensive secret-scanner certification. git diff --check showed no whitespace errors, only Windows LF/CRLF conversion notices.

Real-host credentials were absent in this local process (presence checks only). No connection to the actual FLC DB/bucket or real Stripe account was attempted. Real row/object counts are UNKNOWN. The fixture DB is memory-only and closed by afterAll, removing every synthetic row; no real data or storage object was created or deleted. No production migration, external notification, paid service, public deployment or DNS change was executed. Backup/restore, monitoring, proxy-origin behavior, production auth and real phone/event connectivity remain acceptance gates.

Coordination: opened issues #3 (approved staging verification) and #4 (customer payment/fulfillment and launch inputs). CTO_COORDINATION.md contains the specific corrective instructions and role ownership. No CTO account assignment or direct communication was fabricated. GitHub Actions verification workflow is added; its execution status must be reported separately after push/PR.

Native Git push failed because Windows Git Credential Manager could not launch (MSYS access denied; no username available with interactive prompts disabled). Connected GitHub permissions remain writable. The verified tree is being transferred with GitHub Git-object tools, preserving PR #2 ancestry. Local hardening commits d97ec2c and b63af1d are retained; a connector-created commit may have a different commit ID even when its source tree is byte-identical. This is transport fallback, not a claim that native push succeeded.
