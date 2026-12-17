# haidermohsin.com

Service storefront and client workspace built with TanStack Start, Supabase, and Cloudflare Workers.
Site content falls back to `src/lib/seed.ts` when Supabase is not configured.

## Local development

```sh
bun install
Copy-Item .env.example .env
bun run dev
```

Add local Supabase and Turnstile values to `.env` as needed. Keep server secrets out of `VITE_*`
variables and never commit `.env`.

## Useful commands

```sh
bun run typecheck
bun run test
bun run build
```

Cloudflare deploys are built with `bun run build` first; use `bun run deploy` only when intentionally
deploying from the authenticated Cloudflare account. See [production setup](docs/deployment-secrets.md)
for Supabase Auth, secrets, email, Turnstile, Gemini, and launch checks.

`supabase/setup.sql` and the upgrade SQL files are generated from `src/lib/seed.ts` and
`scripts/gen-sql.ts`. Edit those sources, then run `bun scripts/gen-sql.ts`.

The client workspace stores assistant conversations in Supabase. Existing databases need the
unapplied `supabase/migrations/0001_app_shell_chat_storage.sql` migration; review `HANDOFF.md` and
`SETUP.md` before applying it. Public `/assistant` conversations remain unsaved.
