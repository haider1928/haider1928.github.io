# Deployment secrets

Configure these values in the Cloudflare Worker environment, never in frontend source or git.

| Variable                       | Purpose                                                                 |
| ------------------------------ | ----------------------------------------------------------------------- |
| `SUPABASE_URL`                 | Supabase project URL used by server functions                           |
| `SUPABASE_SERVICE_ROLE_KEY`    | Server-only Supabase service key                                        |
| `TURNSTILE_SECRET_KEY`         | Server verification secret for guest checkout                           |
| `VITE_TURNSTILE_SITE_KEY`      | Public Turnstile widget site key                                        |
| `RESEND_API_KEY`               | Sends order confirmation and claim emails                               |
| `NOTIFY_EMAIL_FROM`            | Verified sender address, for example `Orders <orders@haidermohsin.com>` |
| `NOTIFY_EMAIL_TO`              | Haider's new-request notification address                               |
| `SITE_URL`                     | Canonical site URL used in email links                                  |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Existing Gemini server secret                                           |

Configure the Google OAuth provider in Supabase Authentication:

1. Create an OAuth client in Google Cloud.
2. Add the Supabase callback URL from Authentication > Providers > Google.
3. Add `https://haidermohsin.com/account` and `https://haidermohsin.com/portal` as authorized redirect URLs.
4. Enable email confirmation in Supabase and set the site URL to `https://haidermohsin.com`.

Resend requires a verified sending domain. The confirmation email is sent only after the guest order is saved.

Payoneer MVP setup:

1. In Payoneer, create a payment request/invoice with the agreed USD amount.
2. Add the payment-request URL in the hidden `/admin` order screen.
3. The client sees the link only while the payment item is `due`.
4. Haider changes the item to `paid` only after he verifies the receipt. The browser redirect is never authoritative.
