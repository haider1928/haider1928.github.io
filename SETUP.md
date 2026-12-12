# haidermohsin.com — setup & handoff

Until Supabase is connected, the site shows built-in starter content and the contact form offers "send by email / WhatsApp" instead of saving.

## Client portal and AI (do these once)

1. Supabase → SQL Editor → paste all of `supabase/setup.sql` → Run (safe to re-run; adds portal tables and new services).
2. Cloudflare → Workers → haider1928-github-io → Settings → Variables and Secrets → add secret `GEMINI_API_KEYS`
   with your keys separated by commas (or `GEMINI_API_KEY_1`, `_2`, …). Optional `GEMINI_MODEL`.
   Google counts limits per project, not per key, so keys from the same project share one limit.
   Free-tier Gemini data may be used by Google; don't put client secrets in progress updates.
3. Supabase → Authentication → URL Configuration: Site URL `https://haidermohsin.com`, add redirects `https://haidermohsin.com/portal**` and `https://haidermohsin.com/admin`. For local development, also allow `http://localhost:3000/admin`.
4. Supabase → Authentication → Providers: enable Google (needs a Google Cloud OAuth client ID and secret).
   Keep "Confirm email" ON. This is required: portal access is matched by verified email.
   "Allow new users to sign up" ON lets visitors register by Google or email link to order; OFF means only accounts you create.
   (This replaces the "turn off sign ups" advice in step 3 below.)
5. Optional: `update public.site_settings set value = 'JazzCash / bank details here' where key = 'payment_instructions';`
6. `/admin` → Projects: add a project with the client's email, describe progress, "Update roadmap with AI", Save.

## 1. Create the database

1. Create a project at supabase.com (region near Pakistan, e.g. Mumbai/Singapore).
2. Open **SQL Editor → New query**, paste all of `supabase/setup.sql`, click **Run**. It is safe to run again.
   (If you change starter content in `src/lib/seed.ts`, regenerate with `bun scripts/gen-sql.ts`.)

## 2. Connect the site (Lovable → Settings → secrets / environment)

| Name                            | Where to find it                                                      | Used by             |
| ------------------------------- | --------------------------------------------------------------------- | ------------------- |
| `VITE_SUPABASE_URL`             | Supabase → Project Settings → API → Project URL                       | public site + admin |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | same page → anon / publishable key                                    | public site + admin |
| `SUPABASE_URL`                  | same as above                                                         | server              |
| `SUPABASE_SERVICE_ROLE_KEY`     | same page → service_role / secret key (**never** in a VITE_ variable) | saving submissions  |
| `RATE_LIMIT_SALT`               | any random string                                                     | spam limits         |

## 3. Your admin account

1. Supabase → **Authentication → Users → Add user** → `hello@haidermohsin.com` with a strong password (tick "auto confirm").
2. Authentication → Providers → Email: turn **off** "Allow new users to sign up".
3. Visit `https://haidermohsin.com/admin` and sign in as `hello@haidermohsin.com`. Use **Forgot password?** on that page to set or reset the password through the verified email address. Only emails in the `admin_emails` table can see data — this is enforced by database security rules, not just the page.

## 4. Email notifications (main channel)

1. Sign up at resend.com → **Domains → Add** `haidermohsin.com` → add the DNS records it shows at your domain registrar → wait for "Verified".
2. Create an API key. Add secrets: `RESEND_API_KEY`, optional `NOTIFY_EMAIL_FROM` (default `Website <notifications@haidermohsin.com>`), optional `NOTIFY_EMAIL_TO` (default hello@haidermohsin.com).

## 5. WhatsApp notifications — options, honestly

**A. CallMeBot (free, 5 minutes, unofficial).** Save +34 644 71 81 99 in your phone, send it "I allow callmebot to send me messages", you get an API key. Add `CALLMEBOT_API_KEY` and `WHATSAPP_NOTIFY_TO=923318888878`. Tradeoff: a free hobby service with no guarantees; fine for alerts to yourself.

**B. WhatsApp Business Cloud API (official, Meta).** Needs a Meta Business account, a phone number that is _not_ already on regular WhatsApp, and business verification. Free-form messages only work within 24 h after _you_ last messaged the business number; otherwise Meta requires an **approved template**. Steps: developers.facebook.com → create app → WhatsApp → get Phone number ID and a permanent token (System User) → create a template, e.g. `new_lead` with body "New website request from {{1}} about {{2}}. Check your admin dashboard." → wait for approval. Secrets: `WHATSAPP_CLOUD_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_NOTIFY_TO=923318888878`, `WHATSAPP_TEMPLATE_NAME=new_lead`, optional `WHATSAPP_TEMPLATE_LANG` (default en_US).

**C. Twilio WhatsApp** works similarly to B (also needs templates) and is paid per message; not wired in, B is cheaper.

Either way, the admin dashboard's **Open WhatsApp** button always works (it opens wa.me with a prefilled reply).

## 6. Telegram (optional)

Talk to @BotFather → `/newbot` → copy token. Message your bot once, then open `https://api.telegram.org/bot<TOKEN>/getUpdates` and copy `chat.id`. Secrets: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`.

Each request is **saved first**; then every configured channel is tried. Results are stored in the submission's `notifications` column. A failed channel never loses the request or the visitor's success message.

## Editing content (Admin → Service catalog)

- Edit service copy, categories, package tiers, Western-market estimates, currency, ordering and publication in `/admin` → **Service catalog**.
- Upload or select SVG artwork in that editor. Assets are stored in the public `service-artwork` Supabase Storage bucket; only allow-listed admins can list and upload them.
- Public service prices are estimates, not fixed quotes. Exact scope and final pricing are agreed with the client.
- **Add a service:** use `/admin` → **Service catalog**. For advanced edits, `services` → Insert row (slug, category_slug from `categories`, name, tagline…). Lists like `includes` are text arrays: `{"Item one","Item two"}`. `process` is JSON: `[{"title":"Step","body":"Text"}]`. Add tiers in `service_packages` (pick the service_id) and FAQs in `faqs`.
- **Create an offer:** `offers` → Insert. Set `service_slug` to link it, `purpose_keys` like `{security}` to personalise, optional `ends_at` to auto-expire, `featured` to show on Home.
- **Hide anything:** untick `published`. **Reorder:** change `sort_order` (lower = first). Quick toggles also exist in `/admin → Quick content`.
- **Add a form question:** `form_questions` → purpose_key (e.g. `business`), key (unique word), label, type (`text`, `textarea`, `select`, `multiselect`, `services`), `options` for selects.
- **Site text, WhatsApp number, email, about story:** `site_settings` (key/value).
- **Achievements:** `achievements` table (starts empty on purpose).
- Prices: the admin catalog editor sets the low and high estimate (`price_amount` and `price_max`) and currency (`USD`, `CAD`, or `EUR`) per package. Leave both amounts blank for a custom quote.

## Admin dashboard (`/admin`)

Search and filter by status, purpose, service and date; click a row for full details; change status (new → contacted → in_progress → won/lost/spam); add private notes; reply by email or WhatsApp; export the filtered list as CSV. The "N new" badge counts unhandled requests.

## Security notes

Public visitors can only read published content. Submissions are written only by the server function (service key) after validation, honeypot and a limit of 3 requests per visitor per 10 minutes, and are readable only by allow-listed admins.

## Filling in the "coming soon" placeholders

In Supabase → Table Editor (after re-running `supabase/setup.sql` once so the new rows exist):

- **site_settings**: set `linkedin_url` and `htb_profile_url`. They appear on the Achievements page and in the Buy pop-up.
- **achievements**: put a URL in the `link` column for any row that shows "Link coming soon" (AI Bug Hunter, Instagram automation pipeline, Board Ready, the LinkedIn write-ups). For `HTB badge` rows, `link` is an optional badge image URL; without it a shield icon is shown.
- Add more repos as new rows with `kind` = `Repository`. Other kinds: `Hardware`, `Live project`, `HTB badge`, `LinkedIn post`, `Upcoming`, `Experience`, `Practice`, `Tools`, `Planned`.
