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
