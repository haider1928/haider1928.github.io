-- Apply after the existing Supabase setup/Batch B schema. Do not apply automatically.
begin;

alter table public.orders add column if not exists idempotency_key uuid;
create unique index if not exists orders_idempotency_key_idx
  on public.orders(idempotency_key) where idempotency_key is not null;

create table if not exists public.assistant_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'New chat' check (char_length(title) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists assistant_conversations_user_idx
  on public.assistant_conversations(user_id, updated_at desc);
alter table public.assistant_conversations enable row level security;
revoke all on public.assistant_conversations from anon;
grant select, insert, update, delete on public.assistant_conversations to authenticated;
grant all on public.assistant_conversations to service_role;
drop policy if exists assistant_conversations_own_all on public.assistant_conversations;
create policy assistant_conversations_own_all on public.assistant_conversations for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop trigger if exists set_updated_at on public.assistant_conversations;
create trigger set_updated_at before update on public.assistant_conversations
  for each row execute function public.set_updated_at();

create table if not exists public.assistant_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.assistant_conversations(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null check (char_length(content) between 1 and 8000),
  created_at timestamptz not null default now()
);
create index if not exists assistant_messages_conversation_idx
  on public.assistant_messages(conversation_id, created_at);
alter table public.assistant_messages enable row level security;
revoke all on public.assistant_messages from anon;
grant select on public.assistant_messages to authenticated;
grant all on public.assistant_messages to service_role;
drop policy if exists assistant_messages_own_read on public.assistant_messages;
create policy assistant_messages_own_read on public.assistant_messages for select to authenticated
  using (exists (
    select 1 from public.assistant_conversations c
    where c.id = assistant_messages.conversation_id and c.user_id = auth.uid()
  ));

commit;
