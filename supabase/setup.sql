-- haidermohsin.com — full Supabase setup. Safe to re-run.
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

create table if not exists public.guest_chat_usage (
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

create table if not exists public.assistant_conversations (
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

create table if not exists public.packages (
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

create table if not exists public.client_order_requests (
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
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('service-artwork', 'service-artwork', true, 1048576, array['image/svg+xml'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists service_artwork_admin on storage.objects;
create policy service_artwork_admin on storage.objects for all to authenticated
  using (bucket_id = 'service-artwork' and public.is_admin())
  with check (bucket_id = 'service-artwork' and public.is_admin());


-- Columns added Dec 2026
alter table public.services add column if not exists thumbnail_url text;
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

-- Seed data ----------------------------------------------------------------
insert into public.site_settings (key,value) values
  ('site_name','Haider Mohsin'),
  ('hero_eyebrow','Independent builder · Connected systems · Lahore'),
  ('hero_title','Make every part of your business talk.'),
  ('hero_subtitle','Web apps, AI agents, bookings, payments, Instagram, WhatsApp and backend systems—connected around how your business actually works.'),
  ('email','hello@haidermohsin.com'),
  ('whatsapp_number','923054761992'),
  ('whatsapp_message','Hi Haider, I found you on haidermohsin.com and wanted to ask about'),
  ('location','Lahore, Pakistan'),
  ('availability','Open for new projects and students'),
  ('about_title','Hi, I''m Haider.'),
  ('about_story','I''m a developer and cybersecurity practitioner from Lahore. I started by writing Python scripts to automate boring things, moved into building full web apps, and got pulled into security once I realised how many of those apps could be broken in an afternoon.

Today I work on both sides: I build products for clients and students, and I test systems the way an attacker would so the people who own them can sleep better. I like small, honest scopes, clear communication and shipping things that actually get used.'),
  ('about_now','Building SkillBridge, a talent marketplace for students of Punjab Group of Colleges, and organising a live attack-and-defend hacking event for student teams.'),
  ('skills','Python, TypeScript, React, Node.js, SQL, Supabase, REST APIs, Linux, Burp Suite, Nmap, OWASP Top 10, Recon & OSINT, LLM agents, Automation'),
  ('github_user','haider1928'),
  ('linkedin_url',''),
  ('htb_profile_url','')
on conflict (key) do nothing;
insert into public.social_links (label,url,icon,sort_order) values
  ('GitHub','https://github.com/haider1928','github',1),
  ('Email','mailto:hello@haidermohsin.com','mail',2)
on conflict (url) do nothing;
insert into public.categories (slug,name,description,icon,sort_order) values
  ('business-websites','Websites for your business','Ready-shaped websites for shops, cafés and professionals.','store',0),
  ('development','Development','Web apps and Python software built to last.','code',1),
  ('security','Security','Find the weak spots before attackers do.','shield',2),
  ('ai-automation','AI & Automation','Agents and scripts that do the busywork.','bot',3),
  ('learning','Learning','Learn Python with a patient, practical tutor.','graduation',4)
on conflict (slug) do nothing;
insert into public.services (slug,category_slug,name,tagline,summary,description,icon,includes,audience,process,purpose_keys,featured,sort_order) values
  ('coffee-shop-website','business-websites','Coffee Shop Website','Your menu, location and opening hours, looking as good as your coffee.','Your menu, location and opening hours, looking as good as your coffee.','Your menu, location and opening hours, looking as good as your coffee. Built to work well on phones, with a clear scope agreed before any work starts.','coffee',array['Menu you can update','Map, hours and directions','WhatsApp order button','Photo gallery']::text[],array['Cafés and coffee shops','Bakeries and dessert shops']::text[],'[{"title":"Talk","body":"You tell me about your business and what the site must do."},{"title":"Design","body":"You approve the look before it is built."},{"title":"Build","body":"Follow progress in your client account."},{"title":"Launch","body":"I put it online and show you how to run it."}]'::jsonb,array['business']::text[],true,10),
  ('restaurant-website','business-websites','Restaurant Website','Menu, reservations and delivery links in one place.','Menu, reservations and delivery links in one place.','Menu, reservations and delivery links in one place. Built to work well on phones, with a clear scope agreed before any work starts.','utensils',array['Digital menu with categories','Table reservation requests','Delivery and WhatsApp links','QR code menu page']::text[],array['Restaurants','Cloud kitchens and food trucks']::text[],'[{"title":"Talk","body":"You tell me about your business and what the site must do."},{"title":"Design","body":"You approve the look before it is built."},{"title":"Build","body":"Follow progress in your client account."},{"title":"Launch","body":"I put it online and show you how to run it."}]'::jsonb,array['business']::text[],true,11),
  ('ecommerce-store','business-websites','E-commerce Store','Sell your products online with a catalogue, cart and order dashboard.','Sell your products online with a catalogue, cart and order dashboard.','Sell your products online with a catalogue, cart and order dashboard. Built to work well on phones, with a clear scope agreed before any work starts.','cart',array['Product catalogue and search','Cart and checkout','Order management dashboard','Cash on delivery and bank transfer options']::text[],array['Clothing and craft brands','Shops moving online from Instagram']::text[],'[{"title":"Talk","body":"You tell me about your business and what the site must do."},{"title":"Design","body":"You approve the look before it is built."},{"title":"Build","body":"Follow progress in your client account."},{"title":"Launch","body":"I put it online and show you how to run it."}]'::jsonb,array['business']::text[],true,12),
  ('portfolio-website','business-websites','Portfolio Website','A personal site that shows your work and gets you contacted.','A personal site that shows your work and gets you contacted.','A personal site that shows your work and gets you contacted. Built to work well on phones, with a clear scope agreed before any work starts.','user',array['Project gallery','About and contact pages','Search engine basics']::text[],array['Photographers and designers','Students and freelancers']::text[],'[{"title":"Talk","body":"You tell me about your business and what the site must do."},{"title":"Design","body":"You approve the look before it is built."},{"title":"Build","body":"Follow progress in your client account."},{"title":"Launch","body":"I put it online and show you how to run it."}]'::jsonb,array['business']::text[],false,13),
  ('booking-website','business-websites','Booking Website','Let customers request appointments without a phone call.','Let customers request appointments without a phone call.','Let customers request appointments without a phone call. Built to work well on phones, with a clear scope agreed before any work starts.','calendar',array['Service list and time requests','Owner dashboard','Email confirmations']::text[],array['Clinics','Gyms, tutors and consultants']::text[],'[{"title":"Talk","body":"You tell me about your business and what the site must do."},{"title":"Design","body":"You approve the look before it is built."},{"title":"Build","body":"Follow progress in your client account."},{"title":"Launch","body":"I put it online and show you how to run it."}]'::jsonb,array['business']::text[],false,14),
  ('salon-website','business-websites','Salon Website','Services, prices and visit requests for your salon.','Services, prices and visit requests for your salon.','Services, prices and visit requests for your salon. Built to work well on phones, with a clear scope agreed before any work starts.','calendar',array['Service and price list','Visit request with preferred time','WhatsApp booking button','Photos of your work']::text[],array['Hair and beauty salons','Barbers and nail studios']::text[],'[{"title":"Talk","body":"You tell me about your business and what the site must do."},{"title":"Design","body":"You approve the look before it is built."},{"title":"Build","body":"Follow progress in your client account."},{"title":"Launch","body":"I put it online and show you how to run it."}]'::jsonb,array['business']::text[],false,16),
  ('landing-page','business-websites','Landing Page','One focused page that gets people to sign up, call or order.','One focused page that gets people to sign up, call or order.','One focused page that gets people to sign up, call or order. Built to work well on phones, with a clear scope agreed before any work starts.','store',array['One page with a clear action','Contact or sign-up form','Fast on phones','Visitor analytics']::text[],array['Product launches and events','Ad campaigns']::text[],'[{"title":"Talk","body":"You tell me about your business and what the site must do."},{"title":"Design","body":"You approve the look before it is built."},{"title":"Build","body":"Follow progress in your client account."},{"title":"Launch","body":"I put it online and show you how to run it."}]'::jsonb,array['business']::text[],false,17),
  ('business-website','business-websites','Business Website','A multi-page site that explains what you do and brings enquiries.','A multi-page site that explains what you do and brings enquiries.','A multi-page site that explains what you do and brings enquiries. Built to work well on phones, with a clear scope agreed before any work starts.','briefcase',array['Up to six pages','Contact form and map','Content you can edit','Search engine basics']::text[],array['Agencies and consultancies','Local service businesses']::text[],'[{"title":"Talk","body":"You tell me about your business and what the site must do."},{"title":"Design","body":"You approve the look before it is built."},{"title":"Build","body":"Follow progress in your client account."},{"title":"Launch","body":"I put it online and show you how to run it."}]'::jsonb,array['business']::text[],false,18),
  ('ai-chatbot','ai-automation','AI Chat Assistant','An assistant on your website that answers customer questions.','An assistant on your website that answers customer questions.','An assistant on your website that answers customer questions. Built to work well on phones, with a clear scope agreed before any work starts.','bot',array['Trained on your business information','Hand-off to WhatsApp or email','Usage limits to control cost']::text[],array['Shops and service businesses','Teams answering the same questions daily']::text[],'[{"title":"Talk","body":"You tell me about your business and what the site must do."},{"title":"Design","body":"You approve the look before it is built."},{"title":"Build","body":"Follow progress in your client account."},{"title":"Launch","body":"I put it online and show you how to run it."}]'::jsonb,array['business']::text[],false,15),
  ('web-development','development','Web Development','Fast, secure websites and web apps, built properly.','From a polished landing page to a full web app with logins, dashboards and a database.','I design and build modern websites and web applications with clean code, sensible hosting and security baked in from day one, not bolted on later. You get something fast on phones, easy to update and safe to grow.','code',array['Responsive, mobile-first design','Frontend and backend development','Database, logins and admin panels','Basic SEO and analytics setup','Security hardening before launch','Handover notes and a walkthrough']::text[],array['Small businesses that need a real website','Founders validating an idea','Teams replacing a slow or outdated site']::text[],'[{"title":"Discovery call","body":"We agree on goals, pages, features and a realistic timeline."},{"title":"Plan & design","body":"A clear scope and a visual direction you approve before code."},{"title":"Build in the open","body":"Regular previews so you see progress and can steer."},{"title":"Launch & handover","body":"Deploy, test, secure, and show you how to run it."}]'::jsonb,array['business']::text[],true,1),
  ('pentesting','security','Pentesting','A real attacker''s view of your app, with a fix list.','Manual penetration testing of web apps and APIs, with clear findings and remediation steps.','I test your application the way a motivated attacker would: authentication, access control, injection, business logic and more. Every finding comes with evidence, impact and a practical fix. Testing only happens with your written permission and an agreed scope.','shield',array['Scoping and rules of engagement','Manual testing based on OWASP guidance','Authentication and access-control checks','API and business-logic testing','Written report with severity and fixes','One free retest of fixed issues']::text[],array['Startups before a launch or investor review','Companies handling customer data','Developers who want a second pair of eyes']::text[],'[{"title":"Scope & permission","body":"We define targets, test window and sign a simple authorisation."},{"title":"Recon & mapping","body":"I map the attack surface and how the app really works."},{"title":"Testing","body":"Hands-on testing for vulnerabilities and logic flaws."},{"title":"Report & retest","body":"Clear findings, a debrief call, and a retest once fixed."}]'::jsonb,array['security','business']::text[],true,2),
  ('security-scan','security','Security Scan','A quick health check for your website''s security.','Automated and manual checks for common misconfigurations, outdated software and exposed data.','A lighter, faster alternative to a full pentest. I scan your site for common issues such as missing security headers, weak TLS, exposed files, outdated plugins and known vulnerabilities, then explain what matters in plain language.','scan',array['Security headers and TLS review','Known-vulnerability and version checks','Exposed files and directories','Basic misconfiguration checks','Plain-language summary with priorities']::text[],array['Small business and WordPress sites','Anyone who''s never had a security check','Teams wanting a quick baseline']::text[],'[{"title":"Share your site","body":"Tell me the domain and confirm you own it."},{"title":"Scan","body":"Automated tools plus manual verification to remove false alarms."},{"title":"Summary","body":"A short report: what''s wrong, how bad it is, how to fix it."}]'::jsonb,array['security','business','exploring']::text[],true,3),
  ('recon','security','Recon','See what the internet already knows about you.','Attack-surface and OSINT reconnaissance: subdomains, exposed services, leaked data and more.','Before attackers strike, they research. I map your organisation''s public footprint: domains, subdomains, open services, technologies, leaked credentials and exposed documents, so you can close doors you didn''t know were open.','radar',array['Domain and subdomain discovery','Exposed services and technologies','Public code and credential leak checks','OSINT on public company footprint','Prioritised findings report']::text[],array['Companies preparing for a pentest','Bug bounty programme owners','Teams with lots of legacy domains']::text[],'[{"title":"Scope","body":"Agree which domains and organisation names are in scope."},{"title":"Discovery","body":"Passive and light active recon across public sources."},{"title":"Report","body":"A map of your attack surface and what to fix first."}]'::jsonb,array['security','business']::text[],false,4),
  ('python-development','development','Python Development','Scripts, tools and backends written in clean Python.','Custom Python software: CLIs, APIs, data processing, scrapers and integrations.','Need a tool that does exactly what you want? I write readable, tested Python: from small utilities to APIs and data pipelines, documented so you or your team can maintain them.','terminal',array['Requirements and design','Clean, documented Python code','APIs, CLIs or data pipelines','Basic tests','Setup and usage guide']::text[],array['Businesses with repetitive data work','Developers who need extra hands','Researchers and students with a project']::text[],'[{"title":"Brief","body":"Tell me the problem, inputs and the result you want."},{"title":"Build","body":"I write and test the code, sharing progress along the way."},{"title":"Deliver","body":"Code, instructions and a short walkthrough."}]'::jsonb,array['business']::text[],false,5),
  ('automation','ai-automation','Automation','Stop doing the same task twice.','Automate spreadsheets, reports, data entry, web tasks and app-to-app workflows.','If you copy, paste, download or click the same things every week, it can probably be automated. I build reliable automations with Python and modern tools that save hours and reduce mistakes.','workflow',array['Workflow review','Automation scripts or integrations','Scheduling and error alerts','Documentation and handover']::text[],array['Small teams drowning in admin','Shops and agencies with manual reporting','Anyone using lots of spreadsheets']::text[],'[{"title":"Map the task","body":"We walk through the workflow step by step."},{"title":"Automate","body":"I build and test the automation with your real data."},{"title":"Run it","body":"Schedule it, monitor it, and hand it over."}]'::jsonb,array['business']::text[],true,6),
  ('agentic-ai-development','ai-automation','Agentic AI Development','AI agents that take real actions, safely.','LLM-powered assistants and agents that use tools, search your data and complete multi-step tasks.','I build AI agents that do more than chat: they look things up, call APIs, fill forms and hand off to humans when needed. With a security background, I pay attention to prompt injection, data leaks and safe permissions.','bot',array['Use-case and feasibility review','Agent design with tools and guardrails','Integration with your data or APIs','Testing for safety and reliability','Deployment and monitoring basics']::text[],array['Businesses exploring practical AI','Support and operations teams','Founders building AI products']::text[],'[{"title":"Use case","body":"Pick a narrow, valuable task for the agent."},{"title":"Prototype","body":"A working demo you can try quickly."},{"title":"Harden","body":"Guardrails, evaluations and safe permissions."},{"title":"Ship","body":"Deploy and measure real results."}]'::jsonb,array['business','collaboration']::text[],true,7),
  ('python-teaching','learning','Python Teaching','Learn Python by building real things.','One-to-one or small-group Python lessons for beginners and intermediates.','Patient, practical lessons tailored to your level and goals, whether that''s passing a course, starting a career, or automating your own work. We learn by building small projects, not memorising syntax.','graduation',array['Level check and learning plan','Live sessions (online)','Hands-on mini projects','Homework and code review','Help with your own projects']::text[],array['Students and complete beginners','Professionals switching careers','Learners stuck on tutorials']::text[],'[{"title":"Intro chat","body":"We talk about your level, goals and schedule."},{"title":"Plan","body":"A personal roadmap of topics and projects."},{"title":"Learn by doing","body":"Regular sessions with practice and feedback."}]'::jsonb,array['learn']::text[],true,8)
on conflict (slug) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'coffee-shop-website'),'Basic','The essentials, online.','Custom quote',1200,2200,'USD','About 1 week',array['Menu you can update','Map, hours and directions','Mobile-friendly']::text[],1) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'coffee-shop-website'),'Standard','Everything listed for this site.','Custom quote',2400,4200,'USD','1–2 weeks',array['Menu you can update','Map, hours and directions','WhatsApp order button','Photo gallery']::text[],2) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'coffee-shop-website'),'Pro','Standard plus launch help.','Custom quote',4500,7500,'USD','2–3 weeks',array['Menu you can update','Map, hours and directions','WhatsApp order button','Photo gallery','Domain and hosting setup','Search engine basics','One month of small changes']::text[],3) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'restaurant-website'),'Basic','The essentials, online.','Custom quote',1800,3500,'USD','About 1 week',array['Digital menu with categories','Table reservation requests','Mobile-friendly']::text[],1) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'restaurant-website'),'Standard','Everything listed for this site.','Custom quote',3500,6500,'USD','1–2 weeks',array['Digital menu with categories','Table reservation requests','Delivery and WhatsApp links','QR code menu page']::text[],2) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'restaurant-website'),'Pro','Standard plus launch help.','Custom quote',7000,12000,'USD','2–3 weeks',array['Digital menu with categories','Table reservation requests','Delivery and WhatsApp links','QR code menu page','Domain and hosting setup','Search engine basics','One month of small changes']::text[],3) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'ecommerce-store'),'Basic','The essentials, online.','Custom quote',3500,6500,'USD','About 1 week',array['Product catalogue and search','Cart and checkout','Mobile-friendly']::text[],1) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'ecommerce-store'),'Standard','Everything listed for this site.','Custom quote',7000,14000,'USD','1–2 weeks',array['Product catalogue and search','Cart and checkout','Order management dashboard','Cash on delivery and bank transfer options']::text[],2) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'ecommerce-store'),'Pro','Standard plus launch help.','Custom quote',15000,30000,'USD','2–3 weeks',array['Product catalogue and search','Cart and checkout','Order management dashboard','Cash on delivery and bank transfer options','Domain and hosting setup','Search engine basics','One month of small changes']::text[],3) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'portfolio-website'),'Basic','The essentials, online.','Custom quote',1000,1800,'USD','About 1 week',array['Project gallery','About and contact pages','Mobile-friendly']::text[],1) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'portfolio-website'),'Standard','Everything listed for this site.','Custom quote',2000,4000,'USD','1–2 weeks',array['Project gallery','About and contact pages','Search engine basics']::text[],2) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'portfolio-website'),'Pro','Standard plus launch help.','Custom quote',4500,8000,'USD','2–3 weeks',array['Project gallery','About and contact pages','Search engine basics','Domain and hosting setup','Search engine basics','One month of small changes']::text[],3) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'booking-website'),'Basic','The essentials, online.','Custom quote',2500,4500,'USD','About 1 week',array['Service list and time requests','Owner dashboard','Mobile-friendly']::text[],1) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'booking-website'),'Standard','Everything listed for this site.','Custom quote',5000,9000,'USD','1–2 weeks',array['Service list and time requests','Owner dashboard','Email confirmations']::text[],2) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'booking-website'),'Pro','Standard plus launch help.','Custom quote',9500,18000,'USD','2–3 weeks',array['Service list and time requests','Owner dashboard','Email confirmations','Domain and hosting setup','Search engine basics','One month of small changes']::text[],3) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'salon-website'),'Basic','The essentials, online.','Custom quote',1600,3000,'USD','About 1 week',array['Service and price list','Visit request with preferred time','Mobile-friendly']::text[],1) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'salon-website'),'Standard','Everything listed for this site.','Custom quote',3200,6000,'USD','1–2 weeks',array['Service and price list','Visit request with preferred time','WhatsApp booking button','Photos of your work']::text[],2) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'salon-website'),'Pro','Standard plus launch help.','Custom quote',6500,11000,'USD','2–3 weeks',array['Service and price list','Visit request with preferred time','WhatsApp booking button','Photos of your work','Domain and hosting setup','Search engine basics','One month of small changes']::text[],3) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'landing-page'),'Basic','The essentials, online.','Custom quote',1200,2500,'USD','About 1 week',array['One page with a clear action','Contact or sign-up form','Mobile-friendly']::text[],1) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'landing-page'),'Standard','Everything listed for this site.','Custom quote',2600,5000,'USD','1–2 weeks',array['One page with a clear action','Contact or sign-up form','Fast on phones','Visitor analytics']::text[],2) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'landing-page'),'Pro','Standard plus launch help.','Custom quote',5500,9000,'USD','2–3 weeks',array['One page with a clear action','Contact or sign-up form','Fast on phones','Visitor analytics','Domain and hosting setup','Search engine basics','One month of small changes']::text[],3) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'business-website'),'Basic','The essentials, online.','Custom quote',2500,4500,'USD','About 1 week',array['Up to six pages','Contact form and map','Mobile-friendly']::text[],1) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'business-website'),'Standard','Everything listed for this site.','Custom quote',5000,9000,'USD','1–2 weeks',array['Up to six pages','Contact form and map','Content you can edit','Search engine basics']::text[],2) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'business-website'),'Pro','Standard plus launch help.','Custom quote',9500,18000,'USD','2–3 weeks',array['Up to six pages','Contact form and map','Content you can edit','Search engine basics','Domain and hosting setup','Search engine basics','One month of small changes']::text[],3) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'ai-chatbot'),'Standard','An assistant on your website that answers customer questions.','Custom quote',2500,6000,'USD','Scoped together',array['Trained on your business information','Hand-off to WhatsApp or email','Usage limits to control cost']::text[],1) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'web-development'),'Landing page','A single, high-converting page.','Custom quote',1200,3000,'USD','About 1 week',array['Up to 1 page','Contact form','Mobile-first']::text[],1) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'web-development'),'Business site','A multi-page site you can grow.','Custom quote',3500,10000,'USD','2–3 weeks',array['Up to 6 pages','CMS or editable content','SEO basics']::text[],2) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'web-development'),'Web app','Custom features, logins and data.','Custom quote',12000,40000,'USD','Scoped together',array['Auth & database','Admin dashboard','Security review']::text[],3) on conflict (service_id,name) do nothing;
insert into public.faqs (service_id,question,answer,sort_order) values ((select id from public.services where slug = 'web-development'),'Which technologies do you use?','Usually React/TypeScript with a managed backend, but I pick what fits your project and budget.',1) on conflict (service_id,question) do nothing;
insert into public.faqs (service_id,question,answer,sort_order) values ((select id from public.services where slug = 'web-development'),'Can I edit the content myself?','Yes. I can set things up so text, images and listings are editable without touching code.',2) on conflict (service_id,question) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'pentesting'),'Focused test','One app area or a small site.','Custom quote',2500,6000,'USD','3–5 days',array['Limited scope','Report with fixes']::text[],1) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'pentesting'),'Full web app','Complete application test.','Custom quote',7000,20000,'USD','1–2 weeks',array['Full scope','API coverage','Retest included']::text[],2) on conflict (service_id,name) do nothing;
insert into public.faqs (service_id,question,answer,sort_order) values ((select id from public.services where slug = 'pentesting'),'Will testing break my site?','I test carefully and agree on what''s off-limits. Production-sensitive tests can run on staging.',1) on conflict (service_id,question) do nothing;
insert into public.faqs (service_id,question,answer,sort_order) values ((select id from public.services where slug = 'pentesting'),'Do you need my written permission?','Always. I never test anything without explicit authorisation from the owner.',2) on conflict (service_id,question) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'security-scan'),'Quick check','Headline issues on one domain.','Custom quote',600,1800,'USD','1–2 days',array['Headers & TLS','Top issues list']::text[],1) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'security-scan'),'Detailed scan','Deeper checks with a written report.','Custom quote',1800,5000,'USD','3–4 days',array['Manual verification','Full report']::text[],2) on conflict (service_id,name) do nothing;
insert into public.faqs (service_id,question,answer,sort_order) values ((select id from public.services where slug = 'security-scan'),'Is this the same as a pentest?','No. A scan finds common, known issues quickly. A pentest goes deep into logic and custom flaws.',1) on conflict (service_id,question) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'recon'),'Recon report','Full attack-surface map.','Custom quote',1200,4000,'USD','3–5 days',array['Subdomains & services','Leak checks','Report']::text[],1) on conflict (service_id,name) do nothing;
insert into public.faqs (service_id,question,answer,sort_order) values ((select id from public.services where slug = 'recon'),'Is recon legal?','Yes, when done on your own assets with permission and using public sources. I stay within the agreed scope.',1) on conflict (service_id,question) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'python-development'),'Script / tool','A focused utility.','Custom quote',800,3500,'USD','Few days',array['Source code','Usage guide']::text[],1) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'python-development'),'API / backend','A service your apps can call.','Custom quote',4500,20000,'USD','1–3 weeks',array['API endpoints','Docs & tests']::text[],2) on conflict (service_id,name) do nothing;
insert into public.faqs (service_id,question,answer,sort_order) values ((select id from public.services where slug = 'python-development'),'Will I own the code?','Yes, you get full source code and rights once the project is paid.',1) on conflict (service_id,question) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'automation'),'Single workflow','Automate one recurring task.','Custom quote',1500,6000,'USD','Few days',array['Script or integration','Guide']::text[],1) on conflict (service_id,name) do nothing;
insert into public.faqs (service_id,question,answer,sort_order) values ((select id from public.services where slug = 'automation'),'What can''t be automated?','Tasks that need real judgement every time. I''ll tell you honestly if automation isn''t worth it.',1) on conflict (service_id,question) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'agentic-ai-development'),'Prototype','A working agent demo.','Custom quote',5000,15000,'USD','1–2 weeks',array['Core flow','Demo']::text[],1) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'agentic-ai-development'),'Production agent','Hardened and integrated.','Custom quote',20000,60000,'USD','Scoped together',array['Guardrails','Integrations','Monitoring']::text[],2) on conflict (service_id,name) do nothing;
insert into public.faqs (service_id,question,answer,sort_order) values ((select id from public.services where slug = 'agentic-ai-development'),'Is my data safe with AI?','I design agents to access only what they need and discuss which AI providers fit your privacy needs.',1) on conflict (service_id,question) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'python-teaching'),'Single session','Try a lesson or get unstuck.','Custom quote',75,150,'USD','1 hour',array['Live session','Notes']::text[],1) on conflict (service_id,name) do nothing;
insert into public.service_packages (service_id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order) values ((select id from public.services where slug = 'python-teaching'),'Monthly plan','Regular weekly lessons.','Custom quote',300,900,'USD','4+ sessions',array['Learning plan','Projects','Code review']::text[],2) on conflict (service_id,name) do nothing;
insert into public.faqs (service_id,question,answer,sort_order) values ((select id from public.services where slug = 'python-teaching'),'Do I need any experience?','No. Complete beginners are very welcome.',1) on conflict (service_id,question) do nothing;
insert into public.faqs (service_id,question,answer,sort_order) values ((select id from public.services where slug = 'python-teaching'),'Are lessons online?','Yes, online by video call, so you can join from anywhere.',2) on conflict (service_id,question) do nothing;
insert into public.packages (slug,name,tagline,included_services,base_price_usd,discount_percent,included,excluded,delivery_time,active,sort_order) values
  ('website-starter','Website Starter','A clear, mobile-first business site to get online.','[{"service_slug":"business-website","package_name":"Basic"}]'::jsonb,2500,0,array['Business Website: Up to six pages','Business Website: Contact form and map','Business Website: Mobile-friendly']::text[],array['Third-party subscriptions and domain or hosting costs.','Features or pages beyond the selected Business Website package.']::text[],'About 1 week',true,1),
  ('growth-stack','Growth Stack','A business website with a website-based AI chat assistant.','[{"service_slug":"business-website","package_name":"Standard"},{"service_slug":"ai-chatbot","package_name":"Standard"}]'::jsonb,7500,0,array['Business Website: Up to six pages','Business Website: Contact form and map','Business Website: Content you can edit','Business Website: Search engine basics','AI Chat Assistant: Trained on your business information','AI Chat Assistant: Hand-off to WhatsApp or email','AI Chat Assistant: Usage limits to control cost']::text[],array['WhatsApp, Instagram, and Facebook integrations; each requires separate platform setup and approval.','Third-party subscriptions and domain or hosting costs.']::text[],'Combined timing agreed after scope review',true,2),
  ('storefront-assistant','Storefront + Assistant','An online shop with a website-based AI chat assistant.','[{"service_slug":"ecommerce-store","package_name":"Standard"},{"service_slug":"ai-chatbot","package_name":"Standard"}]'::jsonb,9500,0,array['E-commerce Store: Product catalogue and search','E-commerce Store: Cart and checkout','E-commerce Store: Order management dashboard','E-commerce Store: Cash on delivery and bank transfer options','AI Chat Assistant: Trained on your business information','AI Chat Assistant: Hand-off to WhatsApp or email','AI Chat Assistant: Usage limits to control cost']::text[],array['WhatsApp, Instagram, and Facebook integrations; each requires separate platform setup and approval.','Third-party subscriptions and domain or hosting costs.']::text[],'Combined timing agreed after scope review',true,3)
on conflict (slug) do nothing;
insert into public.offers (slug,title,description,badge,service_slug,purpose_keys,cta_label,ends_at,featured,sort_order) values
  ('free-consultation','Free 20-minute consultation','Not sure what you need? Book a short call and get honest advice, no obligation.','Free',null,array['business','collaboration','exploring']::text[],'Book a call',null,true,1)
on conflict (slug) do nothing;
insert into public.projects (problem,built,stack,result,slug,title,summary,description,status,tags,highlights,purpose_keys,repo_url,live_url,featured,sort_order) values
  ('Students of Punjab Group of Colleges need a place to show their skills and get paid work.','A marketplace where students buy and sell skills.',array['React','Vite','TypeScript','Tailwind','Supabase']::text[],'The first version is live and still in development.','skillbridge','SkillBridge','A talent marketplace connecting students of Punjab Group of Colleges with real work.','SkillBridge helps students showcase their skills and find freelance and internship opportunities, while giving local businesses an easy way to hire young talent. It''s currently in development.','in_development',array['Marketplace','Web app','Students']::text[],array['Student profiles and skill showcases','Gigs and opportunities board','Built for Punjab Group of Colleges']::text[],array['business','collaboration','exploring']::text[],null,'https://skillbridge.haidermohsin.com/',true,1),
  ('Students rarely get to attack and defend a real website.','An attack-and-defend format where each team builds a vulnerable site and a hardened one.','{}'::text[],'In development. The first session has not been held yet.','live-hacking-event','Live Hacking Event','An attack-and-defend competition where student teams build, break and protect websites.','Each student team builds two sites: one deliberately vulnerable and one hardened. Then teams attack each other''s targets and defend their own in real time. The goal is to teach security by doing it. Currently in development.','in_development',array['Cybersecurity','Event','Education']::text[],array['Attack & defend format','Vulnerable vs secure builds','Hands-on learning for students']::text[],array['security','learn','collaboration']::text[],null,null,true,2),
  ('Make voice calls work on microcontrollers, without a phone or a computer.','A VoIP calling system on ESP32 boards using SIP.',array['ESP32','SIP']::text[],'A working calling system.','voip-esp32','VoIP on ESP32','A voice calling system running on bare ESP32 hardware over SIP.','A fully functional VoIP calling system built on ESP32 microcontrollers.','live',array['Hardware','ESP32','SIP']::text[],'{}'::text[],array['collaboration','exploring']::text[],null,null,true,3),
  ('Matric students need a study plan for their board exams.','A study planner app with an AI assistant and a fox mascot.','{}'::text[],'','board-ready','Board Ready','An AI study planner for matric students, with an assistant and a fox mascot.','A study planner app for students preparing for their matric board exams.','live',array['App','AI','Education']::text[],'{}'::text[],array['learn','exploring']::text[],null,null,true,4)
on conflict (slug) do nothing;
insert into public.achievements (title,description,achieved_on,kind,link,sort_order) values
  ('VoIP calling system on bare ESP32 hardware','Built a fully functional VoIP calling system on bare hardware using ESP32 microcontrollers and SIP.',null,'Hardware',null,1),
  ('OzMed AI','A sysadmin assistant that runs Python, PowerShell and system commands, can be sandboxed, and runs in the background.',null,'Repository','https://github.com/haider1928/ozmed',10),
  ('AI Bug Hunter','An AI agent for security testing.',null,'Repository',null,11),
  ('Instagram automation pipeline','A Python pipeline that fetches content, edits and posts it automatically, and manages the account.',null,'Repository',null,12),
  ('PCTLS SkillBridge','A student marketplace where students buy and sell skills. Built with React, Vite, TypeScript, Tailwind and Supabase. The first version is live and still in development.',null,'Live project','https://skillbridge.haidermohsin.com/',20),
  ('Board Ready','An AI study planner app for matric students, with an AI assistant and a fox mascot.',null,'Live project',null,21),
  ('Constant Champion','4 weekly streaks in a row',null,'HTB badge',null,30),
  ('Cyber Rookie 365','1 year',null,'HTB badge',null,31),
  ('Binary Duo Explorer','2 years',null,'HTB badge',null,32),
  ('Unwavering User','',null,'HTB badge',null,33),
  ('Cyber Starter','',null,'HTB badge',null,34),
  ('Developer','',null,'HTB badge',null,35),
  ('Your request is my demand','',null,'HTB badge',null,36),
  ('LinkedIn profile with consistent content','Established a LinkedIn profile with consistent content uploads.',null,'LinkedIn',null,40),
  ('I Built an AI Agent That Runs Its Own Pentests','',null,'LinkedIn post',null,41),
  ('The Load Balancer That Trusted a Header','Auth bypass to password reset poisoning',null,'LinkedIn post',null,42),
  ('The Password Reset Token That Wasn''t Actually Checked','',null,'LinkedIn post',null,43),
  ('From a Stored XSS to a Cracked MD5','',null,'LinkedIn post',null,44),
  ('Breaking a Remember Me Cookie','',null,'LinkedIn post',null,45),
  ('Web security seminar at Punjab College','Organizing a seminar for 200+ expected students where teams build a vulnerable website and a secure one, then attack and defend them.',null,'Upcoming',null,50),
  ('4 years of hands-on coding','Python automation and scraping, web development and cybersecurity.',null,'Experience',null,60),
  ('Hands-on lab practice','TryHackMe, Hack The Box and PortSwigger labs.',null,'Practice',null,61),
  ('Tools I use','Burp Suite, Nmap, Wireshark, Metasploit, sqlmap, Gobuster, ffuf, Hashcat, John',null,'Tools',null,62),
  ('eJPT certification','',null,'Planned',null,70)
on conflict (title) do nothing;
insert into public.form_purposes (key,label,description,icon,next_step,next_step_href,email_required,sort_order) values
  ('exploring','Just exploring','Having a look around. No pressure at all.','compass','Curious how secure your own site is? Have a look at the Security Scan.','/services/security-scan',false,1),
  ('business','Hire me for business','You have a project, product or problem to solve.','briefcase','Start with a free 20-minute consultation to scope your project.','/contact',true,2),
  ('learn','Learn Python','Lessons for beginners and improvers.','graduation','Students get a special rate. Ask about the student discount.','/services/python-teaching',true,3),
  ('security','Security check','For your website, app or company.','shield','Start with a Security Scan. First-time clients get a reduced price.','/services/security-scan',true,4),
  ('collaboration','Collaboration or other','Events, partnerships, ideas or anything else.','handshake','See what I''m building right now. Maybe we can build together.','/projects',true,5)
on conflict (key) do nothing;
insert into public.form_questions (purpose_key,key,label,help,type,options,required,sort_order) values
  ('exploring','message','Anything you''d like to say? (optional)','','textarea','{}'::text[],false,1),
  ('business','services','Which services are you interested in?','Pick any that apply.','services','{}'::text[],true,1),
  ('business','budget','Rough budget','','select',array['Under $250','$250 – $1,000','$1,000 – $5,000','$5,000+','Not sure yet']::text[],false,2),
  ('business','timeline','Timeline','','select',array['ASAP','Within a month','1–3 months','Flexible']::text[],false,3),
  ('business','message','Tell me about the project','Goals, current situation, links.','textarea','{}'::text[],true,4),
  ('learn','level','Your current level','','select',array['Complete beginner','Know the basics','Intermediate','Advanced']::text[],true,1),
  ('learn','goals','What do you want to achieve?','','textarea','{}'::text[],true,2),
  ('learn','format','Preferred format','','select',array['One-to-one','Small group','Either']::text[],false,3),
  ('security','services','What kind of check?','','services','{}'::text[],false,1),
  ('security','target','Website or company name','Only assets you own or are authorised to test.','text','{}'::text[],true,2),
  ('security','message','What worries you most?','','textarea','{}'::text[],false,3),
  ('collaboration','message','What did you have in mind?','','textarea','{}'::text[],true,1)
on conflict (purpose_key, key) do nothing;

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
