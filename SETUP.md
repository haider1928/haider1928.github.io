# Setup and administration

Follow [the production setup guide](docs/deployment-secrets.md) for Cloudflare build variables and
secrets, Supabase Auth/OAuth, Turnstile, Resend, Gemini, and launch checks.

## Database

`supabase/setup.sql` is the generated full schema for a new project. Generate it with
`bun scripts/gen-sql.ts`; edit the generator and `src/lib/seed.ts`, not generated SQL. Existing
projects should use only the upgrade SQL for work not already applied. If
`supabase/upgrade-batch-b.sql` has been run, do not run it again; the client portal's tables and
policies are already part of that schema.

## Admin and client access

- Admin role is assigned only to confirmed accounts whose email is in `public.admin_emails`.
- Create or invite client accounts from the hidden `/admin` page.
- `/app` is the canonical client workspace. `/portal` remains a compatibility route.
- Never grant admin through signup metadata or a browser-side role selector.

## Editing site content

- Edit service copy, categories, package tiers, ordering, and publication in `/admin` → **Service
  catalog**.
- Upload or select service SVG artwork there. Files are stored in the `service-artwork` Supabase
  Storage bucket; only admins can list and upload them.
- Public service prices are estimates, not fixed quotes. Exact scope and final pricing are
  confirmed by the admin.
- Add offers in `offers`; link them with `service_slug` and set `featured` to show them on Home.
- Edit site text, contact details, and WhatsApp number in `site_settings`.
- Edit form questions in `form_questions`; edit achievements in `achievements`. A null achievement
  link displays the coming-soon state.
- Reorder content with `sort_order` (lower values appear first); unpublish with `published=false`.

## Payments

Payments currently use manual Payoneer request links. Add the admin-approved link to a payment item
and mark it paid only after verifying receipt. Automated checkout and provider webhooks are not
configured in this release; never treat a browser redirect as payment confirmation.
