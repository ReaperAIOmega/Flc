# Launch acceptance

December 10, 2026: **NOT READY for production acceptance.** Target December 18; event December 19–20. This document is the release gate, not a second task backlog. Current owners and dates are in EXECUTION_STATUS.md.

- [ ] Combined review branch has passing clean install, build, lint, typecheck, automated tests and dependency audit; reviewed PR accepted.
- [ ] Real FLC staging access verified; schema migration tested against legacy data with backup and restore rehearsal.
- [ ] Real product originals, packaging photos and source provenance reconciled; only approved products with verified price, stock, SKU and QC visible.
- [ ] Owner can log in, create/edit/upload, review variants/margins, manage inquiry status and export consent-bearing records on a phone.
- [ ] Owner authentication tested behind the real proxy; secrets rotated, customer information inaccessible without a valid session, no leaked secrets.
- [ ] Stripe sandbox checkout and signed deliveries tested at Stripe, including retries, failure, delayed success, reconciliation, stock reservation/decrement, refund and customer confirmation.
- [ ] Public customer checkout and fulfillment implemented; current owner-only test checkout is insufficient. Live payments require explicit separate authorization.
- [ ] Approved shipping, pickup, return/refund and privacy terms replace incomplete drafts; business contact and fulfillment details confirmed.
- [ ] Marketing consent wording/history, unsubscribe and suppression verified before any approved campaign; no unconsented distribution.
- [ ] Permanent owned first-party domain and HTTPS verified; /connect works; physical QR/NFC scans on two phones and mobile data succeed. Attribution verified or explicitly accepted as unavailable.
- [ ] Combined mobile/desktop keyboard and assistive-technology checks pass; links and social metadata checked; performance measured on representative mobile connectivity.
- [ ] Monitoring, error alerts, least-privilege DB/bucket access, backups, restore and rollback tested on existing hosting.
- [ ] Event stock/production/packaging/price list physically counted; slow/no-network fallback rehearsed; payment device tested by owner.
- [ ] Porscha Nicole accepts the exact verified commit and explicitly authorizes release; main and feat/integration then synchronized without history rewrite.

Any unchecked P0 gate prevents a claim of launch readiness. EVIDENCE.md must contain verification results, environment and limitations, not simply a statement that code exists.
