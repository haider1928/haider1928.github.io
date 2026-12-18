# Security and frontend audit

**Context:** Public portfolio, `/app` client workspace, `/admin`, and guest checkout.
**Summary:** Needs work; no P0 found. Reviewed source and SQL policies; no live-browser or database test.

## Ranked findings

- **P1 — Authenticated order writes were not idempotent.** Repeated submits could create separate orders; now sends the client key, stores it in the existing unique column, and returns a matching existing order.
- **P1 — Guest orders relied on Turnstile without a request limit.** Added a per-IP-hash limit; the public contact endpoint now fails closed if its limit query errors.
- **P2 — Cancelled orders could still show unpaid items as payable in the legacy Payments tab.** Unpaid items are now hidden; paid items remain visible with the refund-to-settle note.
- **P2 — Four fallback project records were not verifiable from repository links.** Removed them; “On my desk right now” now includes only in-progress items and stays hidden when empty.
- **P2 — Some admin surfaces display raw Supabase error messages.** Admin-only detail may expose implementation information; replace with user-safe text and server-side logging.

## Controls reviewed

- **RLS / cross-user access:** Orders, projects, payments, requests, profiles, and assistant data have RLS; owner reads are tied to `auth.uid()`, admin writes use `is_admin()`, and service-role writes stay server-side.
- **Secrets:** No secret-shaped credentials found in tracked source; `.env.example` values are blank and server keys are runtime-only. `VITE_*` keys are public by design.
- **Public endpoints:** Guest checkout fails closed on missing/invalid Turnstile; contact submissions hash IPs and enforce a limit. Limits depend on database availability and are not a global spend cap.
- **Refunds:** Terms already describe refunds and revisions, and the footer links Terms.
- **360px / accessibility:** Forms use stacked layouts and labeled controls; the admin table is intentionally horizontally scrollable. No obvious fixed-width checkout or workspace overflow found by code inspection; no device/screen-reader run.

## Frontend design review

| Pillar        | Status          | Notes                                                                          |
| ------------- | --------------- | ------------------------------------------------------------------------------ |
| Frictionless  | Needs attention | Payment and order retry behavior addressed; raw admin errors remain.           |
| Quality Craft | Needs attention | Responsive primitives are present; no Figma/design-system specs were supplied. |
| Trustworthy   | Needs attention | Refund wording exists; admin error details remain overly raw.                  |

**Verdict:** Needs work. **Recommendations:** Sanitize admin errors; verify responsive behavior in a 360px browser and confirm project records before adding them to fallback content.
