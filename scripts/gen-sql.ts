// Generates supabase/setup.sql from src/lib/seed.ts. Run: bun scripts/gen-sql.ts
import { writeFileSync } from "node:fs";
import * as S from "../src/lib/seed";

const q = (v: unknown): string => {
  if (v === null || v === undefined) return "null";
  if (typeof v === "boolean" || typeof v === "number") return String(v);
  if (Array.isArray(v) && v.every((x) => typeof x === "string"))
    return `array[${v.map(q).join(",")}]::text[]`;
  if (typeof v === "object") return `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`;
  return `'${String(v).replace(/'/g, "''")}'`;
};
const ins = (table: string, cols: string[], rows: readonly object[], conflict: string) =>
  rows.length
    ? `insert into public.${table} (${cols.join(",")}) values\n${rows.map((r) => `  (${cols.map((c) => q((r as Record<string, unknown>)[c])).join(",")})`).join(",\n")}\non conflict (${conflict}) do nothing;\n`
    : "";

const columns = `alter table public.services add column if not exists thumbnail_url text;
alter table public.service_packages add column if not exists price_max numeric(10,2);
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'service_packages_price_range') then
    alter table public.service_packages add constraint service_packages_price_range
      check ((price_amount is null or (price_amount > 0 and (price_max is null or price_max >= price_amount)))
        and (price_max is null or price_amount is not null));
  end if;
end $$;
alter table public.projects add column if not exists problem text not null default '';
alter table public.projects add column if not exists built text not null default '';
alter table public.projects add column if not exists stack text[] not null default '{}';
alter table public.projects add column if not exists result text not null default '';
alter table public.projects add column if not exists screenshots text[] not null default '{}';
`;
const artworkStorage = `insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('service-artwork', 'service-artwork', true, 1048576, array['image/svg+xml'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists service_artwork_admin on storage.objects;
create policy service_artwork_admin on storage.objects for all to authenticated
  using (bucket_id = 'service-artwork' and public.is_admin())
  with check (bucket_id = 'service-artwork' and public.is_admin());
`;

const packageSchema = `create table if not exists public.packages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  tagline text not null default '',
  included_services jsonb not null default '[]' check (jsonb_typeof(included_services) = 'array'),
  base_price_usd numeric(10,2) not null check (base_price_usd >= 0),
  discount_percent numeric(5,2) not null default 0 check (discount_percent between 0 and 100),
  final_price_usd numeric(10,2) generated always as
    (round(base_price_usd * (100 - discount_percent) / 100, 2)) stored,
  included text[] not null default '{}',
  excluded text[] not null default '{}',
  delivery_time text not null default '',
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());
alter table public.packages enable row level security;
revoke all on public.packages from anon;
grant select on public.packages to anon, authenticated;
grant insert, update, delete on public.packages to authenticated;
grant all on public.packages to service_role;
drop policy if exists packages_public_read on public.packages;
create policy packages_public_read on public.packages for select to anon, authenticated using (active);
drop policy if exists packages_admin_all on public.packages;
create policy packages_admin_all on public.packages for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop trigger if exists set_updated_at on public.packages;
create trigger set_updated_at before update on public.packages for each row execute function public.set_updated_at();
`;

const guestChatSchema = `create table if not exists public.guest_chat_usage (
  session_hash text primary key check (session_hash ~ '^[0-9a-f]{64}$'),
  message_count smallint not null default 0 check (message_count between 0 and 5),
  updated_at timestamptz not null default now());
alter table public.guest_chat_usage enable row level security;
revoke all on public.guest_chat_usage from anon, authenticated;
grant all on public.guest_chat_usage to service_role;
create or replace function public.consume_guest_chat_message(p_session_hash text)
returns table (allowed boolean, used integer)
language plpgsql security definer set search_path = '' as $$
declare used_count integer;
begin
  if p_session_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid chat session hash';
  end if;
  insert into public.guest_chat_usage (session_hash, message_count)
  values (p_session_hash, 1)
  on conflict (session_hash) do update
    set message_count = public.guest_chat_usage.message_count + 1,
        updated_at = now()
    where public.guest_chat_usage.message_count < 5
  returning message_count into used_count;
  if used_count is null then
    select message_count into used_count
      from public.guest_chat_usage where session_hash = p_session_hash;
    return query select false, used_count;
  else
    return query select true, used_count;
  end if;
end $$;
revoke all on function public.consume_guest_chat_message(text) from public, anon, authenticated;
grant execute on function public.consume_guest_chat_message(text) to service_role;
`;

const guestOrderRateLimitSchema = `create table if not exists public.guest_order_rate_limits (
  ip_hash text primary key check (ip_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz not null default now(),
  request_count smallint not null default 1 check (request_count between 1 and 3));
alter table public.guest_order_rate_limits enable row level security;
revoke all on public.guest_order_rate_limits from anon, authenticated;
grant all on public.guest_order_rate_limits to service_role;
create or replace function public.reserve_guest_order(p_ip_hash text)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare reserved_count smallint;
begin
  if p_ip_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid guest order IP hash';
  end if;
  insert into public.guest_order_rate_limits (ip_hash, window_started_at, request_count)
  values (p_ip_hash, now(), 1)
  on conflict (ip_hash) do update
    set window_started_at = case
          when public.guest_order_rate_limits.window_started_at <= now() - interval '10 minutes'
            then now()
          else public.guest_order_rate_limits.window_started_at
        end,
        request_count = case
          when public.guest_order_rate_limits.window_started_at <= now() - interval '10 minutes'
            then 1
          else public.guest_order_rate_limits.request_count + 1
        end
    where public.guest_order_rate_limits.window_started_at <= now() - interval '10 minutes'
      or public.guest_order_rate_limits.request_count < 3
  returning request_count into reserved_count;
  return reserved_count is not null;
end $$;
revoke all on function public.reserve_guest_order(text) from public, anon, authenticated;
grant execute on function public.reserve_guest_order(text) to service_role;
`;

const assistantChatSchema = `create table if not exists public.assistant_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'New chat' check (char_length(title) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());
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
  created_at timestamptz not null default now());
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
`;

const clientOrderRequestSchema = `create table if not exists public.client_order_requests (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  request_type text not null check (request_type in ('change_package','cancel')),
  requested_package_slug text,
  message text not null default '' check (char_length(message) <= 1000),
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  admin_response text not null default '' check (char_length(admin_response) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (request_type = 'change_package' and requested_package_slug is not null)
    or (request_type = 'cancel' and requested_package_slug is null)
  ));
create unique index if not exists one_pending_client_order_request
  on public.client_order_requests(order_id) where status = 'pending';
create index if not exists client_order_requests_user_idx
  on public.client_order_requests(user_id, created_at desc);
alter table public.client_order_requests enable row level security;
revoke all on public.client_order_requests from anon;
grant select, insert, update, delete on public.client_order_requests to authenticated;
grant all on public.client_order_requests to service_role;
revoke insert, update, delete on public.client_order_requests from authenticated;
grant select on public.client_order_requests to authenticated;
drop policy if exists client_order_requests_own_read on public.client_order_requests;
drop policy if exists client_order_requests_admin_all on public.client_order_requests;
create policy client_order_requests_own_read on public.client_order_requests for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy client_order_requests_admin_all on public.client_order_requests for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop trigger if exists set_updated_at on public.client_order_requests;
create trigger set_updated_at before update on public.client_order_requests
  for each row execute function public.set_updated_at();

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'client_projects'
    ) then
    alter publication supabase_realtime add table public.client_projects;
  end if;
end $$;
`;

const schema = `-- haidermohsin.com — full Supabase setup. Safe to re-run.
-- Paste into Supabase → SQL Editor → Run.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- Admin allow-list -------------------------------------------------------
create table if not exists public.admin_emails (email text primary key);
insert into public.admin_emails (email) values ('hello@haidermohsin.com') on conflict do nothing;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.admin_emails a
    join auth.users u on lower(u.email) = lower(a.email)
    where u.id = (select auth.uid()) and u.email_confirmed_at is not null)
$$;
revoke all on function public.is_admin() from public;
revoke all on function public.is_admin() from anon;
grant execute on function public.is_admin() to authenticated;

${guestChatSchema}
${guestOrderRateLimitSchema}
${assistantChatSchema}

-- Content tables -----------------------------------------------------------
create table if not exists public.site_settings (
  key text primary key, value text not null default '', updated_at timestamptz not null default now());

create table if not exists public.social_links (
  id uuid primary key default gen_random_uuid(), label text not null, url text not null unique, icon text not null default 'link',
  sort_order int not null default 0, published boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(), slug text not null unique, name text not null, description text not null default '',
  icon text not null default 'code', sort_order int not null default 0, published boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(), slug text not null unique,
  category_slug text not null references public.categories(slug) on update cascade,
  name text not null, tagline text not null default '', summary text not null default '', description text not null default '',
  icon text not null default 'code', includes text[] not null default '{}', audience text[] not null default '{}',
  process jsonb not null default '[]', purpose_keys text[] not null default '{}',
  featured boolean not null default false, sort_order int not null default 0, published boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table if not exists public.service_packages (
  id uuid primary key default gen_random_uuid(), service_id uuid not null references public.services(id) on delete cascade,
  name text not null, description text not null default '', price_label text not null default 'Custom quote',
  price_amount numeric(10,2), price_max numeric(10,2), currency text not null default 'USD', delivery text not null default '',
  features text[] not null default '{}', sort_order int not null default 0, published boolean not null default true,
  constraint service_packages_price_range check ((price_amount is null or (price_amount > 0 and (price_max is null or price_max >= price_amount)))
    and (price_max is null or price_amount is not null)),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (service_id, name));

${packageSchema}

create table if not exists public.faqs (
  id uuid primary key default gen_random_uuid(), service_id uuid references public.services(id) on delete cascade,
  question text not null, answer text not null, sort_order int not null default 0, published boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (service_id, question));

create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(), slug text not null unique, title text not null, description text not null default '',
  badge text not null default 'Offer', service_slug text references public.services(slug) on update cascade on delete set null,
  purpose_keys text[] not null default '{}', cta_label text not null default 'Learn more', starts_at timestamptz, ends_at timestamptz,
  featured boolean not null default false, sort_order int not null default 0, published boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(), slug text not null unique, title text not null, summary text not null default '',
  description text not null default '', status text not null default 'in_development' check (status in ('live','in_development','archived','concept')),
  tags text[] not null default '{}', highlights text[] not null default '{}', purpose_keys text[] not null default '{}',
  repo_url text, live_url text, featured boolean not null default false, sort_order int not null default 0, published boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(), title text not null, description text not null default '', achieved_on date,
  kind text not null default 'Milestone', link text, sort_order int not null default 0, published boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table if not exists public.form_purposes (
  id uuid primary key default gen_random_uuid(), key text not null unique check (key ~ '^[a-z0-9_-]{1,40}$'),
  label text not null, description text not null default '', icon text not null default 'compass',
  next_step text not null default '', next_step_href text not null default '/contact', email_required boolean not null default true,
  sort_order int not null default 0, published boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table if not exists public.form_questions (
  id uuid primary key default gen_random_uuid(), purpose_key text not null references public.form_purposes(key) on update cascade on delete cascade,
  key text not null, label text not null, help text not null default '',
  type text not null default 'text' check (type in ('text','textarea','select','multiselect','services')),
  options text[] not null default '{}', required boolean not null default false, sort_order int not null default 0, published boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (purpose_key, key));

-- Accounts and roles -------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'client' check (role in ('client','admin')),
  full_name text not null default '',
  email text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());

alter table public.profiles enable row level security;
drop policy if exists profiles_own_read on public.profiles;
create policy profiles_own_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_own_update on public.profiles;
create policy profiles_own_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (
    id = auth.uid()
    and role = (select p.role from public.profiles p where p.id = auth.uid())
  );
drop trigger if exists set_updated_at on public.profiles;
create trigger set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;

create or replace function public.handle_new_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, role, full_name, email)
  values (
    new.id,
    case when lower(coalesce(new.email,'')) in (select lower(email) from public.admin_emails) then 'admin' else 'client' end,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.email, '')
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    email = excluded.email;
  return new;
end $$;
revoke all on function public.handle_new_profile() from public, anon, authenticated;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_profile();
insert into public.profiles (id, role, full_name, email)
select u.id,
  case when lower(coalesce(u.email,'')) in (select lower(email) from public.admin_emails) then 'admin' else 'client' end,
  coalesce(u.raw_user_meta_data ->> 'full_name', ''),
  coalesce(u.email,'')
from auth.users u
on conflict (id) do update set email = excluded.email;

-- Private: submissions -----------------------------------------------------
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  purpose text not null, name text not null check (char_length(name) between 1 and 100),
  email text check (email is null or char_length(email) <= 200), phone text check (phone is null or char_length(phone) <= 30),
  services text[] not null default '{}', answers jsonb not null default '{}', source_path text,
  status text not null default 'new' check (status in ('new','contacted','in_progress','won','lost','spam')),
  notes text, notifications jsonb, ip_hash text, user_agent text);

create index if not exists submissions_created_idx on public.submissions (created_at desc);
create index if not exists submissions_status_idx on public.submissions (status);
create index if not exists submissions_ip_idx on public.submissions (ip_hash, created_at);
create index if not exists services_cat_idx on public.services (category_slug, sort_order);
create index if not exists packages_service_idx on public.service_packages (service_id);
create index if not exists faqs_service_idx on public.faqs (service_id);
create index if not exists questions_purpose_idx on public.form_questions (purpose_key);
create unique index if not exists achievements_title_key on public.achievements (title);

-- updated_at triggers, grants and RLS -------------------------------------
do $$
declare t text;
begin
  foreach t in array array['site_settings','social_links','categories','services','service_packages','faqs','offers','projects','achievements','form_purposes','form_questions','submissions'] loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format('create policy admin_all on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
    if t <> 'submissions' then
      execute format('grant select on public.%I to anon', t);
      execute format('drop policy if exists public_read on public.%I', t);
      if t = 'site_settings' then
        execute format('create policy public_read on public.%I for select to anon, authenticated using (true)', t);
      else
        execute format('create policy public_read on public.%I for select to anon, authenticated using (published)', t);
      end if;
    end if;
  end loop;
end $$;

alter table public.admin_emails enable row level security;
revoke all on public.admin_emails from anon, authenticated;
grant all on public.admin_emails to service_role;
revoke all on public.submissions from anon;

-- Client portal ------------------------------------------------------------
create sequence if not exists public.orders_order_number_seq;

create table if not exists public.client_projects (
  id uuid primary key default gen_random_uuid(), order_id uuid, client_email text not null default '',
  title text not null, summary text not null default '', thumbnail_url text, demo_url text,
  status text not null default 'planning' check (status in ('planning','in_progress','completed')),
  progress int not null default 0 check (progress between 0 and 100),
  timeline jsonb not null default '{"stages":[]}', show_public boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  order_number bigint not null default nextval('public.orders_order_number_seq'),
  display_id text generated always as ('HM-' || order_number) stored,
  idempotency_key uuid,
  user_id uuid references auth.users(id) on delete set null,
  contact_email text not null check (char_length(contact_email) between 3 and 200),
  contact_name text not null check (char_length(contact_name) between 1 and 100),
  email text not null default '',
  service_id uuid references public.services(id) on delete set null,
  package_id uuid references public.packages(id) on delete set null,
  quoted_amount_usd numeric(10,2) check (quoted_amount_usd is null or quoted_amount_usd >= 0),
  service_name text not null default '' check (char_length(service_name) <= 120),
  brief_summary text not null default '' check (char_length(brief_summary) <= 2000),
  brief_detail jsonb not null default '{}',
  note text not null default '' check (char_length(note) <= 2000),
  status text not null default 'requested'
    check (status in ('requested','quoted','accepted','awaiting_payment','in_progress','review','completed','cancelled')),
  refund_to_settle boolean not null default false,
  email_verified boolean not null default false,
  claimed_at timestamptz);
alter table public.orders add column if not exists updated_at timestamptz not null default now();
alter table public.orders add column if not exists contact_email text;
alter table public.orders add column if not exists contact_name text;
alter table public.orders add column if not exists service_id uuid references public.services(id) on delete set null;
alter table public.orders add column if not exists package_id uuid references public.packages(id) on delete set null;
alter table public.orders add column if not exists quoted_amount_usd numeric(10,2);
alter table public.orders add column if not exists brief_summary text not null default '';
alter table public.orders add column if not exists brief_detail jsonb not null default '{}';
alter table public.orders add column if not exists email_verified boolean not null default false;
alter table public.orders add column if not exists claimed_at timestamptz;
alter table public.orders add column if not exists idempotency_key uuid;
alter table public.orders add column if not exists order_number bigint;
with numbered_orders as (
  select id, row_number() over (order by created_at, id) as row_number
  from public.orders where order_number is null
)
update public.orders as orders
set order_number = 1000 + numbered_orders.row_number
from numbered_orders where orders.id = numbered_orders.id;
select setval(
  'public.orders_order_number_seq',
  greatest(1000, coalesce((select max(order_number) from public.orders), 1000)),
  true
);
alter table public.orders
  alter column order_number set default nextval('public.orders_order_number_seq'),
  alter column order_number set not null;
alter sequence public.orders_order_number_seq owned by public.orders.order_number;
create unique index if not exists orders_order_number_idx on public.orders(order_number);
alter table public.orders add column if not exists display_id text
  generated always as ('HM-' || order_number) stored;
alter table public.orders add column if not exists refund_to_settle boolean not null default false;
create unique index if not exists orders_idempotency_key_idx
  on public.orders(idempotency_key) where idempotency_key is not null;
update public.orders
set contact_email = coalesce(contact_email, email, ''),
    contact_name = coalesce(contact_name, split_part(coalesce(email,''), '@', 1), 'Guest'),
    brief_summary = coalesce(brief_summary, note, '');
alter table public.orders alter column user_id drop not null;
alter table public.orders drop constraint if exists orders_status_check;
update public.orders
set status = case status
  when 'new' then 'requested'
  when 'draft' then 'requested'
  when 'paid' then 'in_progress'
  when 'delivered' then 'completed'
  else status
end;
alter table public.orders add constraint orders_status_check
  check (status in ('requested','quoted','accepted','awaiting_payment','in_progress','review','completed','cancelled'));

alter table public.client_projects add column if not exists order_id uuid;
do $$
begin
  alter table public.client_projects add constraint client_projects_order_id_fkey
    foreign key (order_id) references public.orders(id) on delete set null;
exception when duplicate_object then null;
end $$;
with unique_projects as (
  select lower(trim(client_email)) as email
  from public.client_projects where order_id is null and length(trim(client_email)) > 0
  group by lower(trim(client_email)) having count(*) = 1
), unique_orders as (
  select lower(trim(contact_email)) as email, min(id::text)::uuid as order_id
  from public.orders
  where contact_email is not null and length(trim(contact_email)) > 0
  group by lower(trim(contact_email)) having count(*) = 1
)
update public.client_projects as projects
set order_id = orders.order_id
from unique_projects, unique_orders as orders
where projects.order_id is null
  and lower(trim(projects.client_email)) = unique_projects.email
  and unique_projects.email = orders.email;
create unique index if not exists client_projects_one_per_order_idx
  on public.client_projects(order_id);

alter table public.client_projects enable row level security;
alter table public.orders enable row level security;
revoke all on public.client_projects, public.orders from anon;
grant select, insert, update, delete on public.client_projects, public.orders to authenticated;
grant all on public.client_projects, public.orders to service_role;

drop policy if exists admin_all on public.client_projects;
drop policy if exists client_projects_admin_all on public.client_projects;
create policy client_projects_admin_all on public.client_projects for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists own_read on public.client_projects;
drop policy if exists client_projects_own_read on public.client_projects;
create policy client_projects_own_read on public.client_projects for select to authenticated
  using (exists (
    select 1 from public.orders where orders.id = client_projects.order_id and orders.user_id = auth.uid()
  ));

drop policy if exists admin_all on public.orders;
drop policy if exists orders_admin_all on public.orders;
create policy orders_admin_all on public.orders for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists own_read on public.orders;
drop policy if exists orders_own_read on public.orders;
create policy orders_own_read on public.orders for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists own_insert on public.orders;
drop policy if exists orders_own_insert on public.orders;
drop policy if exists own_claim on public.orders;
drop policy if exists orders_own_claim on public.orders;

create or replace function public.is_allowed_order_transition(current_status text, next_status text)
returns boolean language sql immutable set search_path = '' as $$
  select case current_status
    when 'requested' then next_status in ('quoted','cancelled')
    when 'quoted' then next_status in ('accepted','cancelled')
    when 'accepted' then next_status in ('awaiting_payment','in_progress','cancelled')
    when 'awaiting_payment' then next_status in ('in_progress','cancelled')
    when 'in_progress' then next_status in ('review','cancelled')
    when 'review' then next_status in ('in_progress','completed','cancelled')
    else false
  end
$$;
revoke all on function public.is_allowed_order_transition(text, text) from public, anon, authenticated;
grant execute on function public.is_allowed_order_transition(text, text) to service_role;
create or replace function public.enforce_order_transition() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status is distinct from old.status
    and not public.is_allowed_order_transition(old.status, new.status) then
    raise exception 'Invalid order status transition: % -> %', old.status, new.status
      using errcode = '23514';
  end if;
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    new.refund_to_settle := exists (
      select 1 from public.payments where order_id = old.id and status = 'paid'
        and was_refunded = false
    );
  end if;
  return new;
end $$;
drop trigger if exists enforce_order_transition on public.orders;
create trigger enforce_order_transition before update of status on public.orders
  for each row execute function public.enforce_order_transition();

drop trigger if exists set_updated_at on public.client_projects;
create trigger set_updated_at before update on public.client_projects for each row execute function public.set_updated_at();
drop trigger if exists set_updated_at on public.orders;
create trigger set_updated_at before update on public.orders for each row execute function public.set_updated_at();

create or replace function public.claim_guest_orders() returns integer
language plpgsql security definer set search_path = '' as $$
declare claimed_count integer;
begin
  if not exists (
    select 1 from auth.users
    where id = auth.uid() and email_confirmed_at is not null
  ) then
    return 0;
  end if;
  update public.orders
  set user_id = auth.uid(), claimed_at = now(), email_verified = true
  where user_id is null
    and email_verified = true
    and lower(contact_email) = lower(coalesce(auth.jwt() ->> 'email', ''));
  get diagnostics claimed_count = row_count;
  return claimed_count;
end $$;
revoke all on function public.claim_guest_orders() from public;
revoke all on function public.claim_guest_orders() from anon;
grant execute on function public.claim_guest_orders() to authenticated;

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  title text not null,
  description text not null default '',
  amount_usd numeric(10,2) not null check (amount_usd > 0),
  status text not null default 'due' check (status in ('due','to_verify','paid')),
  provider text not null default 'manual-payoneer',
  provider_ref text,
  payment_url text,
  due_order int not null default 0,
  due_date date,
  was_refunded boolean not null default false,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());

create index if not exists payments_order_idx on public.payments(order_id, due_order);
alter table public.payments enable row level security;
revoke all on public.payments from anon;
grant select on public.payments to authenticated;
grant all on public.payments to service_role;

drop policy if exists payments_own_read on public.payments;
drop policy if exists payments_admin_all on public.payments;
create policy payments_own_read on public.payments for select to authenticated
  using (exists (
    select 1 from public.orders o
    where o.id = payments.order_id and o.user_id = auth.uid()
  ));
drop policy if exists payments_admin_all on public.payments;
create policy payments_admin_all on public.payments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop trigger if exists set_updated_at on public.payments;
create trigger set_updated_at before update on public.payments for each row execute function public.set_updated_at();

alter table public.payments add column if not exists due_date date;
alter table public.payments add column if not exists was_refunded boolean not null default false;
alter table public.payments drop constraint if exists payments_status_check;
update public.payments
set was_refunded = (status = 'refunded'),
    status = case
      when status = 'queued' then 'due'
      when status = 'refunded' then 'paid'
      else status
    end;
alter table public.payments alter column status set default 'due';
alter table public.payments add constraint payments_status_check
  check (status in ('due','to_verify','paid'));

${clientOrderRequestSchema}

-- Public showcase: only safe columns of projects marked public. No client emails or timelines.
create or replace function public.showcase()
returns table (id uuid, title text, summary text, thumbnail_url text, demo_url text, status text, progress int)
language sql stable security definer set search_path = public as $$
  select id, title, summary, thumbnail_url, demo_url, status, progress
  from public.client_projects where show_public order by updated_at desc limit 24
$$;
revoke all on function public.showcase() from public;
grant execute on function public.showcase() to anon, authenticated;

-- Thumbnails
insert into storage.buckets (id, name, public) values ('thumbnails', 'thumbnails', true) on conflict (id) do nothing;
drop policy if exists thumbnails_admin on storage.objects;
create policy thumbnails_admin on storage.objects for all to authenticated
  using (bucket_id = 'thumbnails' and public.is_admin()) with check (bucket_id = 'thumbnails' and public.is_admin());

-- Public service artwork; only admins can list or upload objects.
${artworkStorage}

-- Columns added Dec 2026
${columns}
-- Seed data ----------------------------------------------------------------
`;

let seed = "";
seed += ins(
  "site_settings",
  ["key", "value"],
  Object.entries(S.seedSettings).map(([key, value]) => ({ key, value })),
  "key",
);
seed += ins("social_links", ["label", "url", "icon", "sort_order"], S.seedSocials, "url");
seed += ins(
  "categories",
  ["slug", "name", "description", "icon", "sort_order"],
  S.seedCategories,
  "slug",
);
seed += ins(
  "services",
  [
    "slug",
    "category_slug",
    "name",
    "tagline",
    "summary",
    "description",
    "icon",
    "includes",
    "audience",
    "process",
    "purpose_keys",
    "featured",
    "sort_order",
  ],
  S.seedServices,
  "slug",
);
for (const s of S.seedServices) {
  const sid = `(select id from public.services where slug = ${q(s.slug)})`;
  for (const p of s.packages)
    seed += `insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values (${sid},${q(p.name)},${q(p.description)},${q(p.price_label)},${q(p.price_amount)},${q(p.price_max)},${q(p.currency)},${q(p.delivery)},${q(p.features)},${p.sort_order}) on conflict (service_id,name) do nothing;\n`;
  for (const f of s.faqs)
    seed += `insert into public.faqs (service_id,question,answer,sort_order) values (${sid},${q(f.question)},${q(f.answer)},${f.sort_order}) on conflict (service_id,question) do nothing;\n`;
}
seed += ins(
  "packages",
  [
    "slug",
    "name",
    "tagline",
    "included_services",
    "base_price_usd",
    "discount_percent",
    "included",
    "excluded",
    "delivery_time",
    "active",
    "sort_order",
  ],
  S.seedPackages,
  "slug",
);
seed += ins(
  "offers",
  [
    "slug",
    "title",
    "description",
    "badge",
    "service_slug",
    "purpose_keys",
    "cta_label",
    "ends_at",
    "featured",
    "sort_order",
  ],
  S.seedOffers,
  "slug",
);
seed += ins(
  "projects",
  [
    "problem",
    "built",
    "stack",
    "result",
    "slug",
    "title",
    "summary",
    "description",
    "status",
    "tags",
    "highlights",
    "purpose_keys",
    "repo_url",
    "live_url",
    "featured",
    "sort_order",
  ],
  S.seedProjects,
  "slug",
);
seed += ins(
  "achievements",
  ["title", "description", "achieved_on", "kind", "link", "sort_order"],
  S.seedAchievements,
  "title",
);
seed += ins(
  "form_purposes",
  [
    "key",
    "label",
    "description",
    "icon",
    "next_step",
    "next_step_href",
    "email_required",
    "sort_order",
  ],
  S.seedPurposes,
  "key",
);
seed += ins(
  "form_questions",
  ["purpose_key", "key", "label", "help", "type", "options", "required", "sort_order"],
  S.seedPurposes.flatMap((p) => p.questions.map((qq) => ({ ...qq, purpose_key: p.key }))),
  "purpose_key, key",
);
// empty text[] needs a cast
// Copy fixes for databases seeded earlier (only touches rows still holding the old text).
const fixes = `
update public.form_purposes set next_step = 'Curious how secure your own site is? Have a look at the Security Scan.' where next_step = 'Curious how secure your own site is? Try a free quick security check.';
update public.form_purposes set next_step = 'Start with a Security Scan. First-time clients get a reduced price.' where next_step = 'Want a free quick security check? Start with a Security Scan.';
update public.projects set live_url = 'https://skillbridge.haidermohsin.com/' where slug = 'skillbridge' and live_url is null;
update public.site_settings set value = replace(value, 'Pick a service, tap Buy, and I''ll reply personally.', 'Tell me what you need and I''ll reply personally.') where key = 'hero_subtitle';
update public.offers set published = false
where slug in ('security-scan-discount', 'student-python-discount');
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'services' and column_name = 'fiverr_url'
  ) then
    execute 'update public.services set fiverr_url = null where fiverr_url is not null';
  end if;
end $$;
delete from public.site_settings where key = 'fiverr_url';
delete from public.social_links
where lower(url) like '%fiverr.com/%'
   or lower(url) like '%instagram.com/%'
   or lower(url) like '%instagr.am/%'
   or lower(url) like '%ig.me/%';
insert into public.site_settings (key, value) values ('payment_instructions', '') on conflict (key) do nothing;
`;
const out = (schema + seed + fixes).replace(/array\[\]::text\[\]/g, "'{}'::text[]");
writeFileSync("supabase/setup.sql", out);
console.log("wrote supabase/setup.sql", out.length);

// Upgrade for a database that is already seeded: new services, price ranges, case studies.
const cat = S.seedCategories.find((c) => c.slug === "business-websites")!;
let up = `-- haidermohsin.com catalog upgrade (Dec 2026). Run once in Supabase -> SQL Editor.
-- Catalog prices and package selections follow src/lib/seed.ts; existing package edits are preserved.
begin;
${columns}
${packageSchema}
${guestChatSchema}
${guestOrderRateLimitSchema}
alter table public.orders add column if not exists package_id uuid references public.packages(id) on delete set null;
alter table public.orders add column if not exists quoted_amount_usd numeric(10,2);
${artworkStorage}`;
up += ins("categories", ["slug", "name", "description", "icon", "sort_order"], [cat], "slug");
up += ins(
  "services",
  [
    "slug",
    "category_slug",
    "name",
    "tagline",
    "summary",
    "description",
    "icon",
    "includes",
    "audience",
    "process",
    "purpose_keys",
    "featured",
    "sort_order",
  ],
  S.seedServices,
  "slug",
);
for (const s of S.seedServices) {
  const sid = `(select id from public.services where slug = ${q(s.slug)})`;
  for (const p of s.packages)
    up += `insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values (${sid},${q(p.name)},${q(p.description)},${q(p.price_label)},${q(p.price_amount)},${q(p.price_max)},${q(p.currency)},${q(p.delivery)},${q(p.features)},${p.sort_order}) on conflict (service_id,name) do update set price_amount = excluded.price_amount, price_max = excluded.price_max, currency = excluded.currency;\n`;
}
up += ins(
  "packages",
  [
    "slug",
    "name",
    "tagline",
    "included_services",
    "base_price_usd",
    "discount_percent",
    "included",
    "excluded",
    "delivery_time",
    "active",
    "sort_order",
  ],
  S.seedPackages,
  "slug",
);
up += ins(
  "projects",
  [
    "slug",
    "title",
    "summary",
    "description",
    "status",
    "tags",
    "highlights",
    "purpose_keys",
    "repo_url",
    "live_url",
    "featured",
    "sort_order",
    "problem",
    "built",
    "stack",
    "result",
  ],
  S.seedProjects,
  "slug",
);
for (const p of S.seedProjects)
  up += `update public.projects set problem = ${q(p.problem)}, built = ${q(p.built)}, stack = ${q(p.stack)}, result = ${q(p.result)} where slug = ${q(p.slug)} and problem = '';\n`;
up += `delete from public.site_settings where key = 'fiverr_url';
update public.offers set published = false
where slug in ('security-scan-discount', 'student-python-discount');
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'services' and column_name = 'fiverr_url'
  ) then
    execute 'update public.services set fiverr_url = null where fiverr_url is not null';
  end if;
end $$;
delete from public.social_links
where lower(url) like '%fiverr.com/%'
   or lower(url) like '%instagram.com/%'
   or lower(url) like '%instagr.am/%'
   or lower(url) like '%ig.me/%';
`;
up += "commit;\n";
writeFileSync("supabase/upgrade-2026-12.sql", up.replace(/array\[\]::text\[\]/g, "'{}'::text[]"));
console.log("wrote supabase/upgrade-2026-12.sql", up.length);

const packageSelections = new Map(
  S.seedPackages.flatMap((item) =>
    item.included_services.map((selection) => [
      `${selection.service_slug}:${selection.package_name}`,
      selection,
    ]),
  ),
);
const packageServices = S.seedServices.filter((service) =>
  [...packageSelections.values()].some((selection) => selection.service_slug === service.slug),
);
let batchA = `-- Generated by scripts/gen-sql.ts. Batch A package and guest-chat migration.
begin;
${columns}
${packageSchema}
${guestChatSchema}
alter table public.orders add column if not exists package_id uuid references public.packages(id) on delete set null;
alter table public.orders add column if not exists quoted_amount_usd numeric(10,2);
${artworkStorage}`;
batchA += ins(
  "categories",
  ["slug", "name", "description", "icon", "sort_order"],
  S.seedCategories.filter((category) =>
    packageServices.some((service) => service.category_slug === category.slug),
  ),
  "slug",
);
batchA += ins(
  "services",
  [
    "slug",
    "category_slug",
    "name",
    "tagline",
    "summary",
    "description",
    "icon",
    "includes",
    "audience",
    "process",
    "purpose_keys",
    "featured",
    "sort_order",
  ],
  packageServices,
  "slug",
);
for (const service of packageServices) {
  for (const selection of packageSelections.values()) {
    if (selection.service_slug !== service.slug) continue;
    const item = service.packages.find((candidate) => candidate.name === selection.package_name);
    if (!item)
      throw new Error(`Missing package selection ${service.slug}/${selection.package_name}`);
    batchA += `insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order)
values ((select id from public.services where slug = ${q(service.slug)}),${q(item.name)},${q(item.description)},${q(item.price_label)},${q(item.price_amount)},${q(item.price_max)},${q(item.currency)},${q(item.delivery)},${q(item.features)},${item.sort_order})
on conflict (service_id,name) do update set price_amount = excluded.price_amount, price_max = excluded.price_max, currency = excluded.currency;
`;
  }
}
batchA += ins(
  "packages",
  [
    "slug",
    "name",
    "tagline",
    "included_services",
    "base_price_usd",
    "discount_percent",
    "included",
    "excluded",
    "delivery_time",
    "active",
    "sort_order",
  ],
  S.seedPackages,
  "slug",
);
batchA += `delete from public.site_settings where key = 'fiverr_url';
update public.offers set published = false
where slug in ('security-scan-discount', 'student-python-discount');
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'services' and column_name = 'fiverr_url'
  ) then
    execute 'update public.services set fiverr_url = null where fiverr_url is not null';
  end if;
end $$;
delete from public.social_links
where lower(url) like '%fiverr.com/%'
   or lower(url) like '%instagram.com/%'
   or lower(url) like '%instagr.am/%'
   or lower(url) like '%ig.me/%';
commit;
`;
writeFileSync(
  "supabase/upgrade-batch-a.sql",
  batchA.replace(/array\[\]::text\[\]/g, "'{}'::text[]"),
);
console.log("wrote supabase/upgrade-batch-a.sql", batchA.length);

const batchB = `-- Generated by scripts/gen-sql.ts. Batch B client portal request workflow.
begin;
${clientOrderRequestSchema}
commit;
`;
writeFileSync(
  "supabase/upgrade-batch-b.sql",
  batchB.replace(/array\[\]::text\[\]/g, "'{}'::text[]"),
);
console.log("wrote supabase/upgrade-batch-b.sql", batchB.length);

const functionAclUpgrade = `-- Generated by scripts/gen-sql.ts. Restrict security-definer function execution.
begin;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
revoke all on function public.handle_new_profile() from public, anon, authenticated;
revoke all on function public.claim_guest_orders() from public, anon;
grant execute on function public.claim_guest_orders() to authenticated;
commit;
`;
writeFileSync("supabase/upgrade-function-acls.sql", functionAclUpgrade);
console.log("wrote supabase/upgrade-function-acls.sql", functionAclUpgrade.length);
