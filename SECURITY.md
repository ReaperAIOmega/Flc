# Security requirements and findings

Reviewed December 10, 2026. No production security certification is claimed.

## Remediation in the combined review branch

- Critical GHSA-qx66-fv34-fjm8 affected the original react-start 1.168.26 and start-server-core. Upgrade to react-start 1.168.60 with router 1.170.41; verify resolved start-server-core >=1.169.39. Maintainer advisory: https://github.com/TanStack/router/security/advisories/GHSA-qx66-fv34-fjm8 . Audit results are in EVIDENCE.md.
- Native owner login/product/operations/logout POSTs check the exact external origin. A reverse proxy rewriting hosts needs operator-set PUBLIC_SITE_URL. Client forwarding headers never grant permission. Missing Origin/Referer is accepted only with same-origin Fetch Metadata.
- Native forms are bounded while streaming, even without Content-Length: 32 KiB ordinary forms; 49 MiB product form (six 8 MiB photos plus fields). Per-photo format/size validation remains in products.server.ts. Framework server-function and reverse-proxy body limits still need actual-host verification.
- Static paths cannot escape dist/client or expose dotfiles through encoded traversal or Windows separators.
- Photo responses use private, no-store; unpublishing cannot rely on a previously cached shared public response expiring later. Files already downloaded by a visitor cannot be recalled.
- CSV exports quote cells and prefix formula-leading customer input. Consent and consent timestamp are included in current-page lead/request exports.
- .env.* is ignored. Legacy destructive integration checks require explicit isolated DB confirmation and explicit target URL; never run them against the business database.

## Owner authentication assessment

Current single-owner shared secret is server-only, constant-time compared, with HMAC-signed 12-hour cookies, HttpOnly/SameSite=Strict and Secure off localhost. Rotation invalidates old cookies. Database-backed attempt ceilings fail closed on storage failure. These properties are retained, not a claim of a full production identity system.

Remaining limitations: no individual accounts/MFA, per-session revocation, recovery or session audit trail; a stolen token remains valid until expiry/secret rotation; global five-attempt ceiling can be abused to deny owner sign-in; concurrent rate-limit behavior needs integration/load evidence. Prefer existing-host identity with MFA if available; do not add a paid identity service or incompatible auth rewrite without architecture review. Require a high-entropy unique owner secret and documented recovery before release.

## Required production controls

Rotate owner/database/storage/payment credentials before public deployment. Keep them in existing host secret settings, never in source, issues, exports, screenshots, logs or frontend bundles. Separate restricted sandbox/live keys. Keep live keys rejected by the current sandbox-only integration. Never collect card data on this app.

Verify actual proxy trust, request ceilings, TLS, security headers/CSP, log redaction, database least privilege, private bucket policies, decoded image/dimension limits, migration privileges and restoration. Current schema helpers execute CREATE TABLE at runtime; use separate migration privileges and plan a compatible deployment migration strategy.

Current lead consent stores a boolean/timestamp but lacks complete consent wording/version and unsubscribe/suppression. Do not send marketing until those are implemented and approved. Existing sandbox webhook status transitions do not fulfill real orders or synchronize stock; keep customer/live checkout blocked.

Report security findings privately through the repository operator. Do not attach exploit payloads, customer data or secrets to public issues.
