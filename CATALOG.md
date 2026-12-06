# Catalog reconciliation and release status

**ROSv4 · Issue #1 · Public release HOLD**

Production readiness target December 18, 2026. Winter Wonderland Craft & Vendor Market at Peachtree Mall December 19–20, 2026.

## Source inventory

The [reconciliation ledger](catalog/reconciliation.json) lists each exact original from `IMG_0069.jpeg` through `IMG_0102.jpeg`. All 34 are missing from this checkout, repository branch history and releases, the supplied workspace, and the connected Drive filename search. The Drive brand-name search returned no matches. No standard asset, luxury recreation, or branded gift packaging photograph was supplied or attributable to this catalog. Zero products, variants, or photos were created from the ledger. Existing database records and storage objects were outside this environment's access.

The approved master logo is `public/logo-1.png` and retains SHA-256 `dd233720e58e16569a2512f1e30a7af8369feec0f6c94b94c9fa454c16a1abb1`.

## Owner catalog workflow

1. In the existing Product Manager, locate a matching product before creating a record. Keep its UUID and slug. Assign each verified mold geometry its own record, including distinct snowflake molds. Keep colors and finishes under that geometry as variants.
2. In Store Operations, record category, geometry, dimensions with units, customization, QC and production targets. Approve catalog details when verified. Unknown dimensions, costs, prices, stock, or event allocation can stay blank. The original legacy price and stock fields are retained for historical compatibility. Public prices and availability come from the verified variant records.
3. Reconcile source IDs and the current catalog export before assigning a final `FLC-[CATEGORY]-[0001]` code. Use `FLC-TMP-[CATEGORY]-[0001]` in the meantime. Global SKU and barcode uniqueness are enforced in the database. Base SKU changes preserve product IDs and rekey their variant prefixes in one transaction. Barcodes and the stable product QR path are in the export. Event allocation is subtracted from total stock when deriving online availability.
4. Upload verified product photos in the existing Product Manager. Save the exact source filename or owner-supplied source identifier in Store Operations, along with image type and alt text. A recreation requires the source reference and recreation filename or ID in the provenance field. Approve each file individually. Public captions identify standard and luxury digital recreations. The product flag, QA checks, final SKU, approved image and verified variant price and stock all gate public visibility. Gift packaging belongs in the separate packaging ledger and awaits its own actual photographs and review.
5. Keep storefront publication on HOLD until authorized. Build and use only a private review environment for this branch.

## Launch blockers

- Supply the 34 originals, any actual standard and luxury recreations, and actual branded gift packaging photographs. Reconcile each mold and check product IDs and SKUs against the existing inventory export. Verify dimensions, pricing, cost, customization, QC, variant counts, event allocation and image approvals with the owner.
- Confirm the isolated FLC database, owner passphrase and private object storage. Initialize the existing product and intake tables in the approved staging database, then apply `migrations/001_storefront.sql` there and verify legacy rows and storage access. Review and approve the migration separately before any production run.
- For the private Stripe sandbox, configure `FLC_SANDBOX_CHECKOUT=enabled`, the exact HTTPS origin in `FLC_SANDBOX_ORIGIN`, the restricted test key in `STRIPE_SANDBOX_KEY` and the sandbox endpoint signing secret in `STRIPE_SANDBOX_WEBHOOK_SECRET`. Register `/api/checkout/webhook` for `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, and `checkout.session.expired`. Verify the hosted test payment and incoming webhook in the real sandbox. The branch supports only owner-accessible test checkout. Customer payments, stock reservations, fulfillment, shipping, tax, and live payment workflows require separate approval and implementation.
- Porscha Nicole needs to approve the shipping, pickup, returns, exchanges, privacy and terms-of-sale drafts, confirm market details beyond the supplied dates and venue, and explicitly authorize public release.

### Policy drafting notes · internal

Confirm fulfillment methods, shipping territories and costs, delivery estimates, market pickup and uncollected orders. Confirm return windows, exchanges, custom-piece exceptions, damage reporting and refund handling. Confirm data collection and retention for custom inquiries, mailing-list consent, payment processing, and the studio's contact for privacy requests. Confirm jurisdiction and terms of sale with the owner before publishing any text.
