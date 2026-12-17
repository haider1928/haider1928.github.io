# Production setup

The site uses Supabase for Auth and data, Cloudflare Workers for server functions, Gemini for AI,
Cloudflare Turnstile for guest checkout, and Resend for order email. Never put service keys or
provider API keys in source code, `VITE_*` variables, or chat. `.env.example` contains names only.

## 1. Supabase

The connected project is in the `ap-south-1` region. For a new environment, apply the generated
schema with `bun scripts/gen-sql.ts` followed by `supabase/setup.sql`. For an existing environment,
apply only the upgrade SQL files that match its current schema. If Batch B was already applied,
do not rerun it; apply `supabase/upgrade-function-acls.sql` once to restrict legacy function grants.

In **Project Settings → API**:

- Set `VITE_SUPABASE_URL` to the project URL as a Cloudflare build variable.
- Set `VITE_SUPABASE_PUBLISHABLE_KEY` to the public publishable/anon key as a Cloudflare build
  variable. Never use the service-role key here.
- Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` as Cloudflare Worker runtime values; the
  service-role key must be stored as a secret.

The existing production database already has Batch B and function-ACL hardening. For persistent
client chat and guest-order idempotency, review and manually apply
`supabase/migrations/0001_app_shell_chat_storage.sql` after those migrations. Never rerun
`supabase/upgrade-batch-b.sql`; builds do not execute SQL.

In **Authentication → URL Configuration**:

- Site URL: `https://haidermohsin.com`
- Allow redirects used by the app: `https://haidermohsin.com/app`,
  `https://haidermohsin.com/admin`, and `https://haidermohsin.com/order/**`.
- Add the exact localhost origin and callback paths used by the local dev server only if testing
  locally.

In **Authentication → Providers**:

- Enable Email (magic links) and Google; keep email confirmation enabled.
- In Google Cloud, create a Web OAuth client and set its authorized redirect URI to the callback
  URL shown by Supabase under the Google provider (`https://<project-ref>.supabase.co/auth/v1/callback`).
  Put the Google client ID and secret only in Supabase's provider settings.
- If clients should be able to create accounts themselves, allow sign-ups. The app grants admin
  access only to addresses in `public.admin_emails`; do not make admin role selectable at signup.
- Enable leaked-password protection under Supabase Auth security settings.
- For production email delivery, configure Supabase Auth SMTP with your email provider. The
  Supabase Auth SMTP credentials are separate from the Resend API key used for order notifications.

Before creating Haider's account, confirm the correct address is in `public.admin_emails` using
Supabase SQL Editor. The database trigger assigns the admin role when that allow-listed address is
created. Do not grant admin access from the browser.

## 2. Cloudflare build variables and Worker secrets

In **Workers & Pages → haider1928-github-io → Settings → Variables and Secrets**, add:

| Name                            | Cloudflare setting          | Source / use                                                                                   |
| ------------------------------- | --------------------------- | ---------------------------------------------------------------------------------------------- |
| `VITE_SUPABASE_URL`             | Build variable              | Supabase Project URL                                                                           |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Build variable              | Supabase public publishable/anon key                                                           |
| `VITE_TURNSTILE_SITE_KEY`       | Build variable              | Public Turnstile site key                                                                      |
| `SUPABASE_URL`                  | Runtime variable            | Same Supabase project URL                                                                      |
| `SUPABASE_SERVICE_ROLE_KEY`     | Runtime secret              | Supabase service-role/secret key; server only                                                  |
| `TURNSTILE_SECRET_KEY`          | Runtime secret              | Turnstile secret key; server verification                                                      |
| `RATE_LIMIT_SALT`               | Runtime secret              | Long random value used to hash visitor identifiers                                             |
| `SITE_URL`                      | Runtime variable            | `https://haidermohsin.com`                                                                     |
| `GEMINI_API_KEYS`               | Runtime secret              | Comma-separated Gemini API keys; or use numbered `GEMINI_API_KEY_1`–`GEMINI_API_KEY_8` secrets |
| `GEMINI_MODEL`                  | Runtime variable (optional) | Model override; the app has fallbacks                                                          |
| `RESEND_API_KEY`                | Runtime secret              | Resend API key for order/claim messages                                                        |
| `NOTIFY_EMAIL_FROM`             | Runtime variable            | Verified sender, e.g. `Website <notifications@haidermohsin.com>`                               |
| `NOTIFY_EMAIL_TO`               | Runtime variable            | Inbox for new order notifications                                                              |

The root `wrangler.jsonc` declares the shared production variables and sets `keep_vars: true`,
so Wrangler deploys keep dashboard-managed variables that are not declared in the file. Secrets
remain dashboard-managed and are not removed by deploys.

Optional notification channels are `CALLMEBOT_API_KEY`, `WHATSAPP_NOTIFY_TO`,
`WHATSAPP_CLOUD_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TEMPLATE_NAME`,
`WHATSAPP_TEMPLATE_LANG`, `TELEGRAM_BOT_TOKEN`, and `TELEGRAM_CHAT_ID`. Add only the channel you
intend to use.

The Turnstile site key is public and is baked into the client build. The secret key is server-only.
Guest checkout now fails closed if the server secret or a valid token is missing. Rebuild and deploy
after changing build variables; runtime secrets can be updated independently.

The chat-storage error is guarded at request time by `SUPABASE_URL` (with
`VITE_SUPABASE_URL` as a fallback) and `SUPABASE_SERVICE_ROLE_KEY`. Both are read by server handlers
at runtime; `guest_chat_usage` and `consume_guest_chat_message` are used later for guest allowance,
not for that configuration guard. The persistent client chat additionally needs the
`assistant_conversations` and `assistant_messages` tables from the migration above. If the error
remains after deploy, verify the Worker runtime variable and secret still exist; `keep_vars: true`
preserves dashboard-managed values but cannot restore one deleted by an earlier deploy. Server logs
identify missing variable names only and never print secret values.

## 3. Turnstile

In Cloudflare **Turnstile**, create a widget for `haidermohsin.com` (include `www.haidermohsin.com`
only if that hostname serves the site). Add its site key as `VITE_TURNSTILE_SITE_KEY` and secret key
as `TURNSTILE_SECRET_KEY` in the matching Cloudflare settings above. Do not use a production widget
secret in local development.

## 4. Resend

Verify `haidermohsin.com` under Resend Domains and publish the DNS records Resend provides. Create an
API key and set `RESEND_API_KEY`. Set `NOTIFY_EMAIL_FROM` to an address on the verified domain and
`NOTIFY_EMAIL_TO` to the inbox that should receive new orders. For Supabase magic-link delivery, set
up Auth SMTP separately in Supabase.

## 5. Gemini

Create API keys in Google AI Studio and add them to the Worker as `GEMINI_API_KEYS` (comma-separated)
or as numbered `GEMINI_API_KEY_1` through `GEMINI_API_KEY_8`. Never use a `VITE_` name. Configure
usage limits in Google AI Studio; key rotation does not increase a project's quota.

## 6. Payments and launch checks

The current payment flow is manual Payoneer: create a payment request/invoice for the admin-approved
amount, add its URL to the payment item in `/admin`, and mark it paid only after verifying receipt.
There is no automated provider webhook/checkout in this release; a browser redirect must never
confirm payment.

Before accepting real orders:

1. Verify the Cloudflare build variables and Worker secrets above.
2. Create and confirm the admin account; verify `/admin` rejects a normal client account.
3. Use a separate client account to test `/app`, order ownership, and request visibility; test an
   anonymous session cannot read private rows or write order requests.
4. Submit a guest checkout with Turnstile, verify the saved order and email, and claim it using the
   email verification link.
5. Review `docs/rls-verification.sql` and the Supabase Security Advisor. `admin_emails` and
   `guest_chat_usage` intentionally have RLS enabled without client policies; access is server-only.
   `is_admin()` and `claim_guest_orders()` are callable by authenticated users for app workflows;
   `showcase()` is intentionally public and returns only approved public project fields.
