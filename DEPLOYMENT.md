# Deployment and recovery

December 10, 2026: review branch only. No production deployment, DNS change, secret rotation or production migration was executed. The existing CTO hosting project and production domain are not independently verified in this workspace. Do not run publish.sh or go-live.sh until the owner explicitly authorizes the accepted release.

## Reproducible installation and verification

Use Node 24.15 or newer and the single committed package-lock.json. Install with npm ci, then run npm run build, npm run typecheck, npm run lint, npm run test:security and the fixture suite (bun test tests/storefront.test.ts). GitHub Actions runs these checks; build must precede typechecking/tests because route types and the handler are generated. npm audit must be reviewed. The install is npm-based because Bun's installer fails/crashes in this Windows sandbox; Bun remains the existing production runtime. Do not create a parallel bun.lock.

Production serving remains bun run serve.ts with dist/client plus dist/server/server.js on port 3000. Existing deployment helpers now install with npm ci, so the hosting image also needs Node/npm. Their Linux port-takeover and publication behavior has not been rehearsed here. Do not start them against the working CTO server merely to test a local build.

## Environment configuration

Store secrets in the existing hosting platform's secret settings. Never commit .env files or print values. Local absence says nothing about the deployed environment.

| Setting | Purpose |
| --- | --- |
| DATABASE_URL | Existing FLC Postgres; separate disposable staging/fixture data |
| OWNER_PASSCODE | Unique high-entropy single-owner secret; rotate before release |
| STORAGE_ENDPOINT_URL, STORAGE_BUCKET, STORAGE_ACCESS_KEY_ID, STORAGE_SECRET_ACCESS_KEY, optional STORAGE_REGION | Existing private photo storage |
| PUBLIC_SITE_URL | Exact owned public HTTPS origin; required for rewritten-host proxy origin checks and print QR generation |
| FLC_SANDBOX_CHECKOUT=enabled | Explicit owner-only sandbox gate |
| FLC_SANDBOX_ORIGIN | Exact external sandbox HTTPS origin |
| STRIPE_SANDBOX_KEY | Restricted test key only, never a live key |
| STRIPE_SANDBOX_WEBHOOK_SECRET | Signature secret for /api/checkout/webhook |

Register sandbox events checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed and checkout.session.expired. Verify delivery in Stripe. A mocked transport is not real sandbox verification. Do not configure live payments as part of this review.

## Staging and migration sequence

1. Identify the approved FLC project, database, private bucket and current deployed commit; record configuration names and access status only.
2. Snapshot the approved staging database and inventory schema/legacy counts. Verify restoration in a separate disposable target. Never connect unrelated databases.
3. Initialize existing product/intake tables in staging, then review/apply migrations/001_storefront.sql. Preserve UUIDs/slugs and verify constraints against real legacy data. This migration is not idempotent; use a migration ledger or explicit precondition check, never blindly re-run it.
4. Configure secrets and origin settings. Run actual owner, intake, lead, upload/publication, export and Stripe sandbox acceptance. Delete only synthetic test rows/objects and record real counts. Legacy integration scripts require ISOLATED_TEST_DATABASE=1 and explicit CHECK_BASE_URL because they clear counters; never target business data.
5. Run combined mobile/browser acceptance and scan first-party /connect. Rehearse backup, restore, monitoring and rollback; record evidence and resource owners.
6. Obtain approved policies/assets, credential rotation and owner acceptance of the exact commit. Only then request release authorization. Keep main and feat/integration synchronized after reviewed acceptance.

## Rollback and reliability acceptance

Retain the last known-good source commit and built artifact, plus a verified encrypted database snapshot under existing infrastructure controls. Application rollback alone is not a database rollback; a pre-migration app may not understand the new schema. Rehearse restore without overwriting customer data, document the operator and expected recovery time, and verify request/order counts after recovery. Actual backup retention, monitoring/alert delivery, TLS/DNS, CI secrets and hosting rollback controls are UNKNOWN until platform access is provided. No invented assurance is recorded.

Production still needs atomic stock/order fulfillment, refund/reconciliation and customer notifications. Sandbox order status does not satisfy those requirements. See LAUNCH_READINESS.md before any publication.

For direct local browser development, set FLC_LOCAL_PREVIEW=1 before npm run dev -- --port 3011 --host 127.0.0.1. Omit it on the existing TLS-proxied CTO host, which retains port-443 HMR. Local preview is not a production deployment.
