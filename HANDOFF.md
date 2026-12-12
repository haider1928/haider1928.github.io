# Handoff for the next AI agent

Owner's request (Dec 2026): client portal + admin, AI service suggester with reference images, AI-built
project timeline (stages -> subtasks, %), Gemini multi-key fallback, project showcase on home/portfolio,
buy services, more categorised services, remove AI-slop look. Push to `main` (Cloudflare deploys it to
haidermohsin.com). Do not rewrite git history (Lovable sync). Keep this file current.

Notes: Cloudflare also builds non-main branches and runs `wrangler deploy`, so branches are NOT safe previews.
The site's Supabase project is niddkmbgbhqjfpwrhviu.

## Done

- [x] Client portal, admin, AI roadmap, assistant, orders (earlier agents)
- [x] Dec 11: hero/header/footer/transition fixes, self-hosted fonts (public/fonts), focus rings and contrast
- [x] Service art (src/components/site/service-art), new services and detail pages
- [x] Package prices (PRICES in src/lib/seed.ts), case-study pages, Gemini fallback tests, rate limit

## Dec 12 (Part D)

- [x] Category colour on service detail header and on portal/admin timeline rings; offer tickets; skills grouped
      (src/lib/skills.ts); detail page entrance, hero shield follows a mouse.
- Cloudflare built and deployed 1ba34ae successfully. The Supabase connector can now reach the project.
- Checked Dec 12: supabase/upgrade-2026-12.sql and copy-2026-12-11.sql have NOT been run (no package has a price).
- Not run at the time: tsc -b, vitest, vite build (agent had no packages). These were run in Part E.

## Dec 12 (Part E)

- [x] Mask temporary client passwords in the Admin Panel and document server-only Gemini environment variables in `.env.example`.
- [x] `bun run typecheck`, `bun run test` (6 files, 20 tests), `bun run build`, and the Impeccable changed-UI detector passed.
- [x] Read-only Supabase check: project is healthy; `hello@haidermohsin.com` is confirmed in Auth and on the admin allow-list. No production data or auth settings were changed.
- Supabase security advisor warns about public execution of `is_admin()` and `showcase()` and disabled leaked-password protection. Review these settings before production account testing.

## Dec 12 (Part F)

- [x] Replace starter single prices with editable USD estimates/ranges for Western markets. Exact client pricing remains admin-approved.
- [x] Add an admin service catalog editor for services, categories, tiers, publishing/order and safe SVG upload/select from Supabase Storage.
- [x] Add admin email-based password recovery, and update the unknown-route page to “Oops, you’re lost” with a homepage link.
- [ ] Apply the generated catalog/storage migration to Supabase after reviewing the proposed price ranges.

## Waiting on owner

- Review the starter price ranges and package scope; update through `/admin` → **Service catalog** or rerun the generated upgrade if you want to restore the starter estimates.
- Add `https://haidermohsin.com/admin` to Supabase Auth's allowed redirect URLs for password recovery.
- Project screenshots: add files to public/projects/ and put their paths in projects.screenshots
- GEMINI_API_KEYS secret; Supabase Google provider, email confirmation, URLs (redirect: https://haidermohsin.com/**)
- Create the admin account

## Remaining

- [ ] `npx tsc -b`, `npx vitest run`, `npx vite build` (no packages in the agent sandbox)
- [ ] Look at the real pages at 1440px and 390px
- [ ] Test sign-in, orders and admin with real accounts (there are no users yet)
- [ ] Let clients change their temporary password; payment gateway; email on new order
