# First Lady Creations — Backlog: Event MVP

Target: one live site a customer can open from the QR code on the table at the
Columbus Winter Wonderland market (Dec 19–20, 2026) — brand story, the five
collections, and a custom-order request that actually reaches the owner.

Nothing here needs a new account, subscription or charge. Items that would are
parked at the bottom under **After the MVP**.

Legend: **P0** blocks the event · **P1** should ship if the inputs arrive ·
**P2** nice to have.

---

## P0-1 — Logo and brand lock-up in place

Replace the dashed `LogoSlot` on `/` with the owner's approved Logo 1 file, and
`public/favicon.png` with the same mark. The crown logo is placed as supplied, not
redrawn.

**Acceptance criteria**
- [ ] The approved Logo 1 file is committed under `public/` and rendered on `/` at every breakpoint, legible against the black ground.
- [ ] `public/favicon.png` is the same mark, square, ≥128 px.
- [ ] No dashed "to be placed here" placeholder remains anywhere on the site.
- [ ] The logo is not recoloured, cropped or re-created; the supplied file is used as-is.
- [ ] Alt text names the business ("First Lady Creations").

**Blocked on:** the owner sending the approved Logo 1 file.

---

## P0-2 — Real photography for the five collections

Replace each `PhotoArea` placeholder with real product photography for Heritage,
After Dark, Signature, Everyday Luxe and Forever.

**Acceptance criteria**
- [ ] Each of the five collections shows a real photo; no "Awaiting owner's photography" placeholder remains.
- [ ] Images are served from `public/` (or committed assets), compressed, and correctly sized for a phone — the landing page stays under a few seconds on mobile data.
- [ ] Every image has descriptive alt text naming the piece, not "image".
- [ ] Photos are portrait 4:5 so the collection grid keeps one rhythm.
- [ ] Photography is the owner's own; no stock or AI-substituted imagery presented as her work.

**Blocked on:** the owner's photos (sent directly, or approval to pull from
@firstladycreations_).

---

## P0-3 — Confirmed product names, prices and event stock

Put real, confirmed names and prices on what is being sold, and mark which pieces
are actually at the December event.

**Acceptance criteria**
- [ ] Every displayed piece has a name and a price confirmed by the owner — no invented names, no "price TBD", no placeholder amounts.
- [ ] Only pieces the owner is bringing to the event are shown as available at the event.
- [ ] Prices render with an explicit currency and are readable at arm's length on a phone.
- [ ] The page never claims stock, "limited quantities" or a deadline that is not real.

**Blocked on:** the owner's confirmed list and the event line-up.

---

## P0-4 — Custom-order request intake

The core new feature: `/custom-order` form → server function → stored request the
owner can read. Design is in `ARCHITECTURE.md`.

**Acceptance criteria**
- [ ] `/custom-order` is reachable from the landing page with one tap.
- [ ] Form captures name, email or phone, piece/collection or "custom", description, optional event date and budget band, and a required consent checkbox.
- [ ] Consent wording and a timestamp are stored with the request.
- [ ] Validation runs on the server; a malformed or missing required field returns a specific error, not a generic failure.
- [ ] A valid submission is stored durably and returns a confirmation screen with a reference the customer can quote.
- [ ] A submission is visible to the owner in a real place (database table or list page) — not only in a log.
- [ ] If storage is unavailable, the customer sees "your request was not sent" plus the Instagram handle as a fallback — never a fake success.
- [ ] A bot submitting the honeypot field is rejected without blocking real customers; no captcha in the customer's path.
- [ ] Tested end-to-end on a phone-sized viewport: submit → confirmation → row visible to the owner.

**Blocked on:** `DATABASE_URL` being provisioned by the lead (owner approves the
database). Everything else can be built before it lands.

---

## P1-5 — Shareable QR entry

The QR code at the table is the front door, so the link it opens must preview well.

**Acceptance criteria**
- [ ] `og:title`, `og:description` and `og:image` are set from real brand assets, so the link previews correctly when a customer shares it.
- [ ] Page title and description name the business and the tagline; no leftover template text ("My site").
- [ ] The QR target is the live site URL, not a preview or `localhost` address.
- [ ] The landing page renders correctly on a phone with JavaScript slow to load (content visible, no blank flash).

**Depends on:** P0-1 (logo for the share image).

---

## P1-6 — Mobile and accessibility pass

**Acceptance criteria**
- [ ] Every interactive element has a tap target of at least 44×44 px.
- [ ] Text meets WCAG AA contrast against the black ground — gold `#c9a227` is checked, not assumed.
- [ ] Keyboard focus is visible on every link, button and field.
- [ ] The page is usable at 320 px wide with no horizontal scroll.
- [ ] Checked on a real phone, not only a resized desktop browser.

---

## P1-7 — Event-day operations

**Acceptance criteria**
- [ ] A pre-market checklist exists and passes: site loads from a phone on mobile data, form submits, the owner can read the new request.
- [ ] The owner knows where to look for incoming requests and how to tell a new one from a handled one.
- [ ] Requests can be exported or read in a list the owner can act on after the market (name, contact, piece, date).

---

## P2-8 — Collection detail pages

One page per collection (`/collections/$slug`) with the full gallery, once there are
enough photos to justify it.

**Acceptance criteria**
- [ ] Each collection has its own page with a real gallery and back navigation to `/`.
- [ ] Pages are generated from a single collection data source, not duplicated markup.
- [ ] A collection with no confirmed photos is not published as an empty page.

---

## Owner decisions recorded

### Lock-up under the crown logo — decided, owner (feat/frontend scope)

The repeated business name and tagline currently printed as visible text directly
under the logo are dropped from the visible layout. They stay in the markup as
accessible text, so the logo keeps its full name for screen readers and search
engines. "Porscha Nicole", her title and the slogan "Art Without Limits" stay
visible as they are.

**Acceptance criteria**
- [ ] No visible repeat of "First Lady Creations" or "Where Creativity Meets Elegance" directly under the logo.
- [ ] The same words remain available as accessible text for that logo.
- [ ] "Porscha Nicole", her title and "Art Without Limits" are still visible on the page.

---

## After the MVP — parked until the owner approves

These all need something the business does not have yet (a paid plan, an account, or
a decision). None of them is required for the December event.

- **Deposits and checkout** — Stripe on the account the owner already holds. Needs
  the owner's go-ahead and a deposit policy; requires real prices first (P0-3).
- **Automated acknowledgement / follow-up email** — needs a transactional email
  provider, i.e. a new paid service. Until then the confirmation screen is the
  receipt.
- **Inventory tracking** — needs a confirmed catalogue and a stock policy.
- **Analytics** — a privacy-respecting, no-cost option only; no tracker that adds a
  subscription or a cookie banner.
- **Instagram feed embed** — an external embed with its own terms and weight; parked
  in favour of committed photos.
- **Pushing to GitHub** — `origin` is configured
  (`https://github.com/ReaperAIOmega/Flc`) but the team holds no credential. Blocked
  until one is provided.
