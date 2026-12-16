# haidermohsin.com — Store, Client Portal & AI Plan

Status: pressure-tested plan. Put this file in the repo root as `PLAN.md`. Every AI agent (Copilot, Claude, Codex) reads it first and continues from the phase marked as current.

---

## 1. What we are building (one paragraph)

A store where global clients buy technical services. A visitor can chat with an AI that picks the right service and writes up their request, review it, and pay. Clients get a portal showing project status and a roadmap. Haider gets an admin panel with his own AI that knows each order and updates the client's roadmap. Changes after purchase are sold as priced "edit services".

Stack (already connected): GitHub → Cloudflare (auto-deploy), Supabase (auth, database, realtime), Google Generative AI (Gemini).

---

## 2. Pressure test: what was shaky, and the fix

| #   | Idea as first described                         | Problem                                                                                           | Decision                                                                                                                                                                                                                                                                   |
| --- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Separate "Client login" button                  | Two doors confuse people, and admin must never be linkable                                        | **One** header button: **Sign in / Create account**. After login the button becomes **My Account**. Admin lives at a hidden `/admin` route, protected by a role check, never in the nav.                                                                                   |
| 2   | Guests can order without an account             | Good for conversion, but guest orders get orphaned and can be hijacked                            | Guest checkout stays. Every order is tied to a **verified email**. After payment, the guest gets a magic link to "claim" the order. Orders attach to an account only after the email is verified.                                                                          |
| 3   | 5 free AI messages, then register               | If counted in the browser, it is bypassed in seconds. Bots can also drain the Gemini quota        | Count **server-side**. Use Supabase **anonymous sign-ins** so every guest has a real session, then upgrade that same user when they register (chat history carries over). Add Cloudflare Turnstile, per-IP rate limits, a max message length and a global daily spend cap. |
| 4   | AI reads and "remembers" each client on its own | AI has no real memory, context grows unbounded, and it can leak across clients                    | The server assembles context deterministically per order (order, messages, milestones, notes, rolling summary). The AI is stateless. A client's AI can only see **that client's** rows (enforced by RLS, not by prompt).                                                   |
| 5   | AI gives the client a custom price for edits    | A client can talk the AI into "$1". Prompt injection is a real risk                               | AI only **proposes** a quote. The server validates it against the service catalog price bands. Inside the band it auto-approves. Outside the band it waits for Haider's approval. The AI can never mark anything paid or set a final price by itself.                      |
| 6   | Roadmap updates when Haider tells the AI        | AI could hallucinate a step and show it to the client instantly                                   | AI outputs **structured JSON operations** (add, rename, reorder, set status). They are schema-validated, shown to Haider as a diff, saved as **draft**, and only **published** to the client after he confirms. Client sees it live via Supabase Realtime.                 |
| 7   | "Price tracking panel, queue the deals"         | Vague                                                                                             | This is **payment milestones**: each order has a queue of installments (deposit, milestone 2, final). Each has a title, description, amount, status (`queued → due → paid`) and a Pay button when due. Same mechanism handles paid edits.                                  |
| 8   | "Just pick any payment platform"                | Stripe does not onboard Pakistan-registered merchants. PayPal is unreliable for Pakistan accounts | See section 4. Build a **provider-agnostic payment layer** so the provider can change without rewriting the app.                                                                                                                                                           |
| 9   | API keys, 4–5 Google keys with fallback         | Keys in frontend code get stolen within hours                                                     | Keys live only as **Cloudflare secrets**, used only inside Cloudflare Functions. Frontend never sees them. Fallback rotation happens server-side. Never commit keys.                                                                                                       |
| 10  | Everything at once                              | Nothing ships                                                                                     | Phased build (section 6). Money flow comes before fancy AI.                                                                                                                                                                                                                |

Also decided:

- Payment confirmation comes from the provider's **webhook**, never from the browser redirect. Webhooks are idempotent.
- Prices are always stored and charged in **USD**.
- A written refund / revision policy and Terms page must exist before taking real money.

---

## 3. Accounts and roles

Roles: `guest` (anonymous session), `client`, `admin`.

- Haider's account is the only `admin`. Set manually in the database, never through any UI or signup.
- Haider can still create client accounts from the admin panel (invite by email).
- Clients stay logged in (long Supabase session, refresh tokens on).
- Sign-in methods: email magic link + Google. (Add others later.)

---

## 4. Payments (recommendation)

**Facts checked:** Stripe's supported-country list does not include Pakistan, so a Pakistan-registered business cannot open a normal Stripe merchant account. Payoneer and Stripe announced a partnership extending **Payoneer Checkout** to merchants in markets including Pakistan.

**Recommendation, in order:**

1. **Payoneer** as the receiving side. Clients pay in USD, money lands in your Payoneer USD balance, then you withdraw to your Pakistani bank (or Payoneer card). This matches what you asked for.
2. **MVP path (works immediately):** Payoneer **payment request / invoice links**. The "Pay" button opens the link; Haider marks it paid (or a webhook does, if available). Slower, but zero risk and no approval wait.
3. **Better path:** **Payoneer Checkout** on the site, if it is enabled for your account. Cards plus local methods, with automatic confirmation.
4. **Backup:** 2Checkout (Verifone) lists card payments for Pakistan, or a merchant-of-record service. Evaluate only if Payoneer Checkout is rejected.

**Action for Haider (cannot be done by code):** log in to Payoneer and confirm (a) is Checkout available on your account, (b) fees, (c) does it send webhooks. Tell the AI agent the result so it picks path 2 or 3.

**Code rule:** implement `PaymentProvider` as an interface (`createPayment`, `verifyWebhook`, `markPaid`) with a `manual-payoneer` implementation first. Swapping to Checkout later is then one file.

Also: keep records for tax purposes in Pakistan (invoices and payment records are stored in the database anyway). Ask an accountant about reporting foreign income.

---

## 5. Data model (Supabase, all tables have RLS ON)

- `profiles` — id (= auth user), role, full_name, email, created_at
- `services` — id, category, title, description, base_price_usd, price_min_usd, price_max_usd, active
- `orders` — id, user_id (nullable for guests until claimed), contact_email, contact_name, service_id, brief_summary, brief_detail (jsonb), status (`draft → review → awaiting_payment → in_progress → delivered → cancelled`), created_at
- `payments` — id, order_id, title, description, amount_usd, status (`queued → due → paid → refunded`), provider, provider_ref, due_order, paid_at
- `milestones` — id, order_id, parent_id (for subtasks), title, description, status (`todo → doing → done`), position, published (bool), icon
- `milestone_drafts` — id, order_id, ops (jsonb), created_by, applied (bool)
- `change_requests` — id, order_id, client_message, ai_summary, proposed_price_usd, approved_price_usd, status (`proposed → needs_admin → approved → paid → rejected`)
- `conversations` / `messages` — id, user_id, order_id (nullable), role, content, created_at
- `ai_usage` — user_id or anon id, ip_hash, day, message_count (powers the 5-message limit and daily caps)
- `admin_notes` — order_id, note

RLS principles:

- Client can read/write only rows where `user_id = auth.uid()`.
- Guests (anonymous users) are treated as users with their own uid.
- Admin policy checks `profiles.role = 'admin'`.
- No table is readable without a policy. Service-role key is used only in server functions.

---

## 6. Build phases

**Phase 0 — Audit and foundation**

- SVG audit and replacement (see rules below).
- Move every secret to Cloudflare env. Remove anything sensitive from the repo.
- Add `/api` Cloudflare Functions folder structure, shared auth helper, shared error format.

**Phase 1 — Accounts, roles, header**

- Single Sign in / Create account button, My Account after login.
- `profiles` + role, protected client portal at `/app` and hidden `/admin`.
- Admin can invite/create client accounts.

**Phase 2 — Services, Buy now, orders (guest + client)**

- Categorised services from `services` table.
- Buy now = short form (name, email, what you need, optional links) → creates order in `review`.
- Review page, then payment step. Confirmation email.
- Claim-order magic link.

**Phase 3 — Payments**

- `PaymentProvider` interface, `manual-payoneer` first.
- Payments queue per order (deposit, milestones, final). Client "Payments" panel with description per item.
- Webhook endpoint (idempotent) ready for Checkout.

**Phase 4 — Client AI agent**

- Dedicated `/assistant` page + button on home (no floating widgets).
- Gemini via server function only, multi-key fallback, streaming.
- Anonymous session, 5 messages, then register prompt (history carries over).
- AI tools: `list_services`, `draft_order` (summary and detail), nothing else. Result is a gig card → Review → Pay.

**Phase 5 — Roadmap**

- Tree timeline UI with big nodes expanding into subtasks, good icons, percent complete.
- Client side panel shows published milestones only, realtime.

**Phase 6 — Admin AI**

- Order picker (dropdown/drop-up) listing requests and orders with search.
- Selecting an order loads deterministic context. Chat with the AI about it.
- AI proposes roadmap ops and payment items as drafts; Haider approves, then they publish.
- Rolling summary stored per order so context stays small.

**Phase 7 — Paid edits**

- Client asks the AI for a change → `change_request` with summary and proposed price.
- In price band: auto-approved and added to payment queue. Outside: waits for admin.
- After payment, the edit appears in the roadmap as a new milestone.

---

## 7. SVG audit rules (Phase 0)

1. Inventory every SVG (inline, files, icons, illustrations, section art) in a table: file/component, where used, rating 1–5, verdict (keep / redo).
2. Anything rated 3 or lower gets replaced.
3. Style: one family for all icons. 24×24 grid, 1.5px stroke, round caps and joins, `currentColor` so dark/light mode works. No random gradient blobs or generic "AI-looking" shapes.
4. Illustrations: simple, distinctive, tied to the actual service (web, automation, security). Optimised paths, `aria-hidden` when decorative, proper `title` when meaningful.
5. Respect `prefers-reduced-motion`. Animate only `transform` and `opacity`.
6. Output a short before/after list in the commit message.

---

## 8. Security checklist (must pass before launch)

- [ ] No API key or service-role key in frontend or repo history
- [ ] RLS enabled on every table, tested with a client account and with an anonymous one
- [ ] Free-message limit enforced server-side; Turnstile on guest chat and Buy now
- [ ] AI cannot set final prices, mark paid, or read other clients' data (tool allow-list)
- [ ] Webhooks verified and idempotent; browser redirect never marks an order paid
- [ ] `/admin` unreachable and API-rejected for non-admins
- [ ] User-supplied text is treated as untrusted in AI prompts (prompt injection)
- [ ] Terms, Privacy and Refund/Revision policy pages live

---

## 9. Working agreement for any AI agent

- Check the repo and `PLAN.md` first, continue from the current phase, do not redo finished work.
- Small commits, pushed often.
- Near the usage limit: push, then write a **Done** list and a **Remaining** list at the bottom of this file under "Progress log".
- No "AI slop" visuals: distinctive typography, intentional layout, restrained motion.

## Progress log

_(agents append here)_

### Done

- Audited all SVG sources and recorded `docs/svg-audit.md`.
- Replaced the favicon and standardized the brand mark to the 24x24 / 1.5px family.
- Added Supabase `profiles` schema, role setup, profile RLS, and guest-order claim support.
- Replaced the header's separate login label with Sign in / Create account, then My Account.
- Existing `/account` and `/portal` remain compatibility routes; `/app` is the canonical client-portal target for the portal migration.
- Added email magic-link and Google sign-in; removed password sign-in from the account flow.
- Updated the hidden `/admin` client-account action to invite clients by email.
- Added guest Buy now form fields, Turnstile support, server-side order insertion, review page, and email/claim-link scaffolding.
- Added order statuses for the review and payment workflow.
- Applied the live Supabase accounts, orders, profiles, claim, and payments migrations.
- Added the `payments` table, RLS, client read access, and hidden-admin-only write access.
- Added manual-Payoneer payment items, payment status controls, and client/guest payment panels.
- Added refund/revision terms and expanded privacy documentation.
- Verified RLS is enabled and anonymous/unauthenticated access is denied or empty.
- Added `docs/deployment-secrets.md` and `docs/rls-verification.sql`.
- Removed personal Fiverr and Instagram profile references while retaining service-platform descriptions.
- Rebuilt `/contact` around the assistant, phone, and email, and added service-specific AI entry points across the site.
- Added the admin-editable `/packages` catalog, server-derived package pricing, and guest package ordering.
- Added server-enforced guest chat quotas and the Batch A package/RLS migration.
- Replaced service thumbnails with one tinted 16:10 illustration system and updated `docs/svg-audit.md`.
- Captured and reviewed service-grid screenshots at 375px, 768px, and 1280px; category filters wrap on mobile.
- Confirmed Batch B is installed in the connected Supabase project: `client_order_requests` exists, all public tables have RLS enabled, the client/admin policies and client-project Realtime publication are present.
- Restricted `is_admin`, `handle_new_profile`, and `claim_guest_orders` execution grants; anonymous users can no longer invoke the internal functions. Kept the safe public `showcase()` projection callable.
- Guest checkout now fails closed if Turnstile is not configured or its token is missing/invalid.
- Updated environment examples and deployment/setup guides to match the actual Cloudflare, Supabase, Gemini, Turnstile, and Resend variable names.
- Verified the database has one admin profile and no client profiles; anonymous SQL privileges are denied for private orders and client-order requests.

### Remaining

- Configure Supabase Google OAuth callback values.
- Verify/configure Cloudflare `TURNSTILE_SECRET_KEY` and `VITE_TURNSTILE_SITE_KEY` before production guest forms.
- Set Resend API and verified sender-domain values.
- Configure Supabase Auth SMTP, allowed redirects, and leaked-password protection.
- Verify/configure the production Cloudflare build variables and Worker secrets from `docs/deployment-secrets.md`.
- Create Payoneer payment requests per order and paste their URLs into the admin payment form.
- Create/invite a client test account, then perform live client/admin/anonymous session acceptance checks; policy and privilege metadata is verified, but no client profile exists yet.
- Batch C: add the order-context admin assistant and audit/repair admin form controls.

### Batch B — implementation update

- Added the canonical `/app` client workspace with Overview, Orders, Roadmap, Plans & services, Payments, Assistant, and Settings tabs. `/portal` remains a compatibility route; header, order review, and sign-in links now use `/app`.
- Added email-scoped roadmap updates through Supabase Realtime, client-owned order/payment queries, editable profile name, and authenticated Gemini chat without the guest message quota.
- Added server-verified package-change and cancellation requests, restricted request visibility with RLS, and admin accept/decline review with a client-visible response. Approval records a decision only; it does not silently change order scope, price, payment, or status.
- Generated `supabase/upgrade-batch-b.sql` from `scripts/gen-sql.ts`; its live migration is now confirmed. Real client/admin account acceptance checks remain outstanding.
