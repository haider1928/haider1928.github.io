# Handoff for the next AI agent

Owner's request (Dec 2026): client portal + admin, AI service suggester with reference images, AI-built
project timeline (stages -> subtasks, %), Gemini multi-key fallback, project showcase on home/portfolio,
buy services, more categorised services, remove AI-slop look. Push to `main` (Cloudflare deploys it to
haidermohsin.com). Do not rewrite git history (Lovable sync). Keep this file current.

Notes: Cloudflare also builds non-main branches and runs `wrangler deploy`, so branches are NOT safe previews.
The site's Supabase project (niddkmbgbhqjfpwrhviu) is not reachable from the owner's Claude connector.

## Done
- [x] Light redesign, no auto popup, 6 new services + category, showcase section (home + /projects)
- [x] /portal: Google / password / email-link sign-in (session persists), roadmap with stages and subtasks, orders
- [x] /admin tabs: requests, projects (AI roadmap, thumbnail upload, public toggle), client accounts, orders
- [x] "Ask AI" assistant with service suggestions + Openverse reference photos; Gemini multi-key/model fallback
- [x] SQL in supabase/setup.sql (generator: scripts/gen-sql.ts)

## Waiting on owner (see SETUP.md top section)
Run SQL, add GEMINI_API_KEYS secret, set Supabase redirect URLs / Google provider, payment details.

## Remaining
- [ ] Let clients change the temporary password in /portal
- [ ] End-to-end test of sign-in, orders, admin and AI after the owner's setup (never run yet)
- [ ] Visual check on phone and desktop; restyle pass on contact, services, achievements pages
- [ ] Online payment gateway (none yet; orders are manual). Email notification on new order
- [ ] `bun run typecheck && bun run test` (could not run: no packages in the agent sandbox)
