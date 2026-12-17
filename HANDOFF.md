# App shell handoff

The current work is on branch `app-shell`; open a reviewed PR into `main`. Do not deploy from this branch, push directly to `main`, apply database migrations, or commit secrets. Cloudflare may deploy non-main branches, so use a safe preview process before merging.

## What changed

- Replaced the `/app` and `/admin` marketing chrome with a responsive collapsible workspace sidebar and focused content areas.
- Added client order details and package/cancellation requests, visible payment links, profile-name setup, admin order/payment confirmations, client selection for projects, and duplicate-safe order submissions.
- Added per-user assistant conversations with owner checks, project context, rename/delete, and row-level policies. Public assistant conversations remain unsaved.
- Added visible labels and contact-method validation; kept legitimate `Web Development` catalog content unchanged.
- Added `supabase/manual-cleanup-test-data.sql` as a review-first cleanup script. No production rows were deleted.

## Production findings

- The live Worker `haider1928-github-io` has bindings named `SUPABASE_URL` (plain text) and `SUPABASE_SERVICE_ROLE_KEY` (secret). Their values were not read or exposed. The code checks them through `process.env` at request time; the Worker uses `nodejs_compat` and a compatibility date that supports populating `process.env`.
- The public database has `guest_chat_usage`, but does not have `assistant_conversations` or `assistant_messages`. Apply the migration below to enable persistent chat. The original “chat storage is not configured” response is emitted only when one of the runtime variables is absent; if it persists after deploying this branch, check the new log entry for the missing variable names.
- The database currently contains one payment with the exact placeholder title `FUck u` and three `Web Development` orders with the same contact and identical brief, created within ten seconds. These are strong duplicate candidates, not proven test records; review the query output and confirm before adding their IDs to the cleanup transaction. One candidate has the placeholder payment attached.

## Database changes to apply

1. Do not rerun Batch B or the function-permission hardening migration; those are already applied.
2. After those existing changes, review and manually apply `supabase/migrations/0001_app_shell_chat_storage.sql`. It adds the chat tables and RLS policies plus the order idempotency column/index.
3. Do not apply `supabase/manual-cleanup-test-data.sql` until you have reviewed its read-only reports and confirmed the duplicate order IDs. Add only confirmed test-order IDs to `cleanup_order_ids`; the named placeholder payment is deleted by exact title.

No migration has been applied by this work.

## Environment

- No new secret values are required. The Worker binding names `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `GEMINI_API_KEY_1` are present.
- Keep the existing browser build variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` configured. `wrangler.jsonc` keeps the public site variables in source and has `keep_vars: true`, so subsequent Wrangler deploys preserve dashboard-managed variables and secrets. Neither setting restores a value already removed before the config fix.

## Validation and manual checks

- TypeScript check, production build, and all 27 tests pass. Changed-file ESLint passes; repository-wide ESLint remains blocked by 1,272 existing formatting errors and 12 warnings (primarily CRLF/Prettier issues).
- Sign in as a client: confirm first-login name setup, switch between Home, Orders, Payments, Assistant, and Settings, and verify only linked orders/payments/roadmaps appear.
- In Assistant, create, rename, delete, and revisit conversations; send a question and verify both messages persist after reload. Confirm another account cannot read or change the first account's conversations. Public `/assistant` remains unsaved.
- Confirm Orders shows the package, price, details, date, status, roadmap, and request controls; submit the same guest order twice and verify there is only one saved order.
- Confirm Payments shows `Pay now` only for due payments with a link, and that Overview's payment-ready notice appears for exactly those items.
- Sign in as an admin: verify Inbox submissions and orders, selected services, project client dropdown, roadmap AI explanation, content forms, workspace switching, and confirmation dialogs before order/payment status changes.
- Submit contact forms with email only and phone only; confirm a submission without either is rejected.
- Inspect the cleanup report first. Run the cleanup transaction only after confirming the three duplicate candidates are test orders and adding their reviewed IDs.

## Not included

- The optional remaining Batch C order-context admin assistant was not added; the requested user-facing client assistant is project-aware.
