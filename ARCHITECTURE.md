# First Lady Creations architecture

Current combined review branch, December 10, 2026. main remains at 792c32b until review. This branch incorporates draft PR #2 (82e9792); production is on HOLD.

## Stack and boundaries

TanStack Start 1.168.60, React 19, matching React Router 1.170.41, Vite 8, Tailwind 4, TypeScript 5.9.3. Existing Bun production runtime and port 3000 remain. Node 24.15+ and package-lock.json/npm ci are the reproducible install/check toolchain. Bun installation failed under this Windows sandbox, so bun.lock is replaced, not maintained alongside an independently resolved lock.

Postgres uses @neondatabase/serverless through src/db.ts. Existing environment is not accessible here. Owner photos use the existing private S3-compatible bucket through src/files.ts. No new database, paid subscription, hosting project or competing architecture was created.

## Features and routes

- /: approved master artwork, founder information, collection navigation and lead capture. Logo hash remains governed by AGENTS.md.
- /collections, /category/$category, /collections/$slug: searchable/filterable storefront and verified product details. src/catalog.ts and src/cart.ts share rules; unapproved products stay hidden.
- /cart: browser cart; quote API validates server-side variant price, currency and available online stock.
- /custom-order and POST /api/custom-order: durable inquiry, server validation and database-backed rate limits; hydrated server function shares the write path.
- /about, /contact, /faq, /care, /policies, /event: customer information; policies are incomplete drafts. Global noindex is intentional during release HOLD and must be reviewed at acceptance.
- /connect: permanent NFC/QR entry redirect to /. Physical URLs must use the approved owned HTTPS domain, never the CTO preview hostname. Source attribution is not implemented.
- /admin/requests, /admin/leads, /admin/products, /admin/products/new, /admin/products/$id/edit, /admin/operations: shared owner gate. Operations handles variants/SKUs, pricing/costs, QC, event allocation, image provenance and inquiry status.
- /api/admin/operations: existing export/write endpoint, extended with paginated lead/inquiry exports. src/csv.ts is the single CSV encoder. Every query checks authorization again.
- /api/product-photo/$photoId: controlled photo lookup and object streaming, private/no-store even for currently public photos.
- /api/checkout/session and /api/checkout/webhook: owner-only restricted-key sandbox checkout and signature-verified test status updates. No public/live customer payment, real inventory reservation/decrement, fulfillment, refund or notification pipeline exists.

## Data

Existing lazy schema helpers create custom_order_requests/custom_order_rate_limits, owner_passcode_attempts, products/product_photos/product_write_rate_limits and mailing_list_leads/mailing_list_rate_limits. This runtime DDL behavior predates the review; actual production DB privileges remain unverified.

migrations/001_storefront.sql proposes flc_catalog, flc_skus, flc_photo_reviews, inquiry statuses, test orders, constraints, currency guard and the flc_public_products view. It is applied only in disposable fixture tests here. Production migration requires existing-data/backup/rollback review. Catalog source references live in catalog/reconciliation.json; all 34 expected originals remain absent from this checkout.

SKU stock includes an event allocation, subtracted from total for online availability. This prevents presenting event-allocated stock as online stock; it is not atomic sale reservation. Sandbox tests deliberately do not decrement real stock.

## Security and operations

src/requestSecurity.server.ts provides exact-origin native admin POST protection and streaming form ceilings. PUBLIC_SITE_URL is explicit operator configuration when a proxy rewrites the request host. Existing 12-hour owner session and five-global-attempt ceiling are retained. src/staticPath.ts bounds public static paths. See SECURITY.md for limitations and release controls.

EVIDENCE.md is the authoritative verification log. EXECUTION_STATUS.md owns task status; CTO_COORDINATION.md owns engineering assignments/directives; LAUNCH_READINESS.md owns acceptance; DEPLOYMENT.md owns deployment/recovery; CATALOG.md owns source reconciliation; OPERATOR_ACTIONS.md owns founder/event workflow. Do not establish duplicate documentation systems.
