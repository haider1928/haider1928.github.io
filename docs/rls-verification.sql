-- Run as Supabase database owner to verify RLS configuration.
select c.relname, c.relrowsecurity
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in (
    'profiles','orders','payments','services','submissions','admin_emails',
    'packages','guest_chat_usage'
  )
order by c.relname;

select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename in ('profiles','orders','payments','submissions','packages','guest_chat_usage')
order by tablename, policyname;

-- Batch A checks run in rolled-back transactions:
-- anon and a non-admin client can read only active packages; client writes affect 0 rows.
-- An admin can update packages; the test update was rolled back.
-- anon cannot read guest_chat_usage or execute consume_guest_chat_message.
-- service_role quota calls returned true for messages 1-5 and false for message 6.
