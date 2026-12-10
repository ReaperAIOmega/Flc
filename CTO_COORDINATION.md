# CTO execution directive

Current review: December 10, 2026. Production acceptance remains December 18; public launch December 19–20. GitHub is authoritative. No direct CTO.new conversation was available or claimed.

## Baseline and ownership

- `main` and `feat/integration`: `792c32b765077a8c86c3aa2f1f182861c2374c82` at last fetch. Existing intake, owner session, products and leads are preserved.
- `feat/frontend`: `2f30ce6`, historical approved-logo work.
- Issue #1 / draft PR #2: `codex/flc-issue-1`, `82e9792`, storefront, catalog operations and owner-only Stripe sandbox. Its commit is merged into the Codex hardening review branch, without advancing main.
- Codex owns `codex/production-hardening-20261130` through review: security, dependency remediation, test integration, permanent QR entry and these records. Do not simultaneously modify its files; create a follow-up branch from the reviewed result.
- CTO owns staging validation and payment/fulfillment completion. These are role assignments, not verified GitHub account assignments.
- Operator owns real assets, business/legal choices, existing platform access and release authorization.

## Corrective instructions

1. Review the combined branch rather than independently merging PR #2 and reimplementing the same fixes. Preserve its merged history. Do not force-push or advance either shared branch until CI and review pass. After accepted review, fast-forward main and feat/integration to the same accepted commit.
2. Use `package-lock.json` and `npm ci`; this branch replaces bun.lock because Bun installation fails in this Windows sandbox. Bun remains the production runtime. Update platform install commands to npm ci; do not regenerate a second lockfile.
3. Set `PUBLIC_SITE_URL` to the exact external HTTPS origin on a reverse-proxied staging host. Owner native POST endpoints reject foreign origins, sibling subdomains and missing browser provenance. Do not trust arbitrary forwarding headers. Repeat login/product/operations/logout tests behind the actual proxy.
4. Apply the proposed storefront migration only in approved isolated FLC staging first. Verify old IDs, source rows, uniqueness and permissions; capture backup and restore evidence. No production migration has been run here.
5. Do not represent sandbox orders as customer orders. Current sandbox webhooks update test status; they do not reserve/decrement real stock, fulfill, refund, calculate shipping/tax or notify customers. Complete these paths and atomic stock accounting before customer checkout can be considered.
6. Run real restricted-key Stripe sandbox checkout and signed event delivery. Prove replay behavior, delays, failures, reconciliation and refunds independently from the mocked fixture. Keep live keys refused and public checkout on HOLD.
7. Marketing sending remains unavailable: add consent wording/version evidence, unsubscribe/suppression and sender configuration before any approved campaign. Existing leads without marketing consent are not a send list.
8. Obtain the 34 original photographs and verified catalog inputs in CATALOG.md. Do not replace them with generated work. Keep packaging distinct and retain the approved logo bytes.
9. Verify the permanent first-party HTTPS origin before generating NFC/QR materials. `/connect` is permanent and redirects to the current homepage; it does not implement attribution. Never print the old CTO preview URL.
10. Verify on a real phone and market network; rehearse offline event operations in OPERATOR_ACTIONS.md. Do not store card numbers or claim offline payment capability.

Tracking: issue #3 covers staging verification. EXECUTION_STATUS.md is the current engineering register; LAUNCH_READINESS.md holds acceptance gates; EVIDENCE.md is the command/result record.
