# Handoff for the next AI agent

Owner's request (Dec 2026): client portal + admin, AI service suggester with reference images, AI-built
project timeline (stages -> subtasks, %), Gemini multi-key fallback, project showcase on home/portfolio,
buy services, more categorised services, remove AI-slop look. Push to `main` (Cloudflare deploys it to
haidermohsin.com). Do not rewrite git history (Lovable sync). Keep this file current.

Notes: Cloudflare also builds non-main branches and runs `wrangler deploy`, so branches are NOT safe previews.
The site's Supabase project (niddkmbgbhqjfpwrhviu) is not reachable from the owner's Claude connector.

## Done
- [x] Client portal, admin, AI roadmap, assistant, orders (earlier agents)
- [x] Dec 11: hero/header/footer/transition fixes, self-hosted fonts (public/fonts), focus rings and contrast
- [x] Service art (src/components/site/service-art), new services and detail pages
- [x] Package prices (PRICES in src/lib/seed.ts), case-study pages, Gemini fallback tests, rate limit

## Waiting on owner
- Confirm the prices and package contents, then run supabase/upgrade-2026-12.sql
- Project screenshots: add files to public/projects/ and put their paths in projects.screenshots
- GEMINI_API_KEYS secret; Supabase Google provider, email confirmation, URLs (redirect: https://haidermohsin.com/**)
- Create the admin account

## Remaining
- [ ] `npx tsc -b`, `npx vitest run`, `npx vite build` (no packages in the agent sandbox)
- [ ] Look at the real pages at 1440px and 390px
- [ ] Test sign-in, orders and admin with real accounts (there are no users yet)
- [ ] Let clients change their temporary password; payment gateway; email on new order
