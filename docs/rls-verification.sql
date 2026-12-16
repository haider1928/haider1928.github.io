-- Run as Supabase database owner to verify RLS configuration.
select c.relname, c.relrowsecurity
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
order by c.relname;

select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
order by tablename, policyname;

-- Confirm server-only/admin-only functions are not executable as anon.
-- showcase() is the intentional exception: its SECURITY DEFINER projection returns only
-- explicitly public project columns, never client email or private timeline data.
select p.proname,
  has_function_privilege('anon', p.oid, 'EXECUTE') as anon_can_execute,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_can_execute
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'is_admin','handle_new_profile','claim_guest_orders',
    'consume_guest_chat_message','showcase'
  )
order by p.proname;

-- Expected: every public table has RLS enabled. admin_emails and guest_chat_usage intentionally
-- have no client policies; service functions use the service role. client_order_requests is
-- readable by its owner and admins; inserts are performed only by the server.
-- Expected function access: anon cannot execute is_admin, handle_new_profile,
-- claim_guest_orders, or consume_guest_chat_message; authenticated can call is_admin and
-- claim_guest_orders; showcase is deliberately executable by anon and authenticated.
--
-- Acceptance still requires real sessions: test an anonymous visitor, a normal client, and the
-- allow-listed admin through the app. Verify one client's orders, payments, projects, and requests
-- are not visible to another client, and that only the admin can review requests or edit content.
