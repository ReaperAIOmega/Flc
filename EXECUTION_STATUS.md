# Engineering execution status

Reviewed December 10, 2026. **Release HOLD; full mission is incomplete.** December 18 is eight days away. Entries marked implemented but untested have not passed acceptance on the real FLC infrastructure. Prior author evidence is retained separately in EVIDENCE.md.

| Deliverable | Priority | Owner | Deadline | Dependency / acceptance | Status / evidence |
| --- | --- | --- | --- | --- | --- |
| Repository baseline and branch preservation | P0 | Codex | Dec 10 | inspect all advertised refs, PRs/issues, preserve implementation | Completed and verified: main 792c32b, PR #2 82e9792, combined review branch |
| Vulnerable TanStack transport upgrade | P0 | Codex | Dec 10 | patched react-start and matching router, clean build/tests/audit | Completed and verified locally: patched pins, build/tests pass, audit 0; EVIDENCE.md |
| Owner native-form origin and body bounds | P0 | Codex | Dec 10 | foreign/sibling origins denied; streamed oversize rejected | Completed and verified at helper boundary; actual proxy verification blocked |
| Session / authorization | P0 | CTO | Dec 11 | rotate strong secret, expiry/cookie/denial and 5-per-15m ceiling under concurrency | Implemented but untested on actual host; synthetic token checks pass |
| Storefront, search, categories, detail, cart, info pages | P0 | Codex / CTO | Dec 11 | PR #2 code, approved real data and browser acceptance | In progress: integrated PR #2; real catalog blocked |
| Product manager, variants, SKUs, QC, COGS, event stock | P0 | CTO | Dec 11 | staging migration, real legacy compatibility and upload tests | Implemented but untested on actual infrastructure |
| Inquiry status, lead management, CSV export | P1 | Codex / CTO | Dec 11 | auth, escaping, consent fields, pagination, real workflow | Completed and verified in isolated fixture: current-page consent fields and CSV helper tests; actual host pending |
| Catalog originals and packaging | P0 | Operator | Dec 11 | 34 source files, confirmed mold geometry, price/cost/count/photography | Requires operator intervention: CATALOG.md and reconciliation ledger |
| Stripe sandbox | P0 | CTO | Dec 11 | real restricted sandbox key, signed webhook and retry evidence | Blocked: only mocked transport evidence; no sandbox access here |
| Customer checkout, inventory reservations, fulfillment, refunds, confirmations | P0 | CTO | Dec 15 | atomic stock, durable orders, reconciliation, approved tax/shipping | In progress: NOT supported by current sandbox-only flow |
| Secure image delivery and upload protection | P0 | CTO / Codex | Dec 12 | no shared cached private images, bounded upload, decoded image and bucket checks | In progress: cache/body fixes; storage E2E and image decoding limits outstanding |
| NFC/QR permanent entry | P1 | Codex / Operator | Dec 11 | owned HTTPS domain, deployed /connect, scan physical print | Implemented but untested on first-party host; domain required |
| Privacy-conscious attribution/conversion reporting | P1 | CTO | Dec 15 | aggregate source allowlist, no customer PII URLs, measured conversions | In progress: not implemented |
| Marketing automation, segmentation, unsubscribe | P1 | CTO / Operator | Dec 15 | approved templates, valid consent/suppression, existing sender | Blocked: no sender configured; no messages sent |
| Privacy/shipping/returns/refunds disclosures | P0 | Operator | Dec 12 | approved actual policies; placeholders do not satisfy acceptance | Requires operator intervention: public release held |
| Revenue targets, alerts, discounts, sales/marketing reports, customer/fulfillment management | P1 | CTO / Operator | Dec 15 | verified business data, actual sales model and acceptance | In progress: broader command center remains incomplete |
| Mobile, accessibility, performance, link regression | P0 | CTO / Codex | Dec 15 | combined branch browser checks and physical phone check | In progress: prior PR #2 author evidence is not independent combined validation |
| Deployment, HTTPS/DNS, monitoring, backups/restore, rollback | P0 | CTO | Dec 16 | existing hosting project access and staging rehearsals | Blocked: actual platform settings unavailable |
| Credential rotation and final owner acceptance | P0 | Operator / CTO | Dec 18 | rotate before deployment, approve exact tested commit, real dry-run | Requires operator intervention |
| Inventory production, packaging, signage, NFC, booth setup | P0 | Operator | Dec 18 | physical count, QC and printed scan rehearsal | Requires operator intervention: physical execution |

No new subscription, live charge, external marketing distribution, production migration or deployment has been performed by this execution. Database row and object counts on the real host remain unknown; synthetic tests must be isolated and cleaned up.
