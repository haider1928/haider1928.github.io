begin;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'client' check (role in ('client','admin')),
  full_name text not null default '',
  email text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists profiles_own_read on public.profiles;
create policy profiles_own_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists profiles_own_update on public.profiles;
create policy profiles_own_update on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = (select p.role from public.profiles p where p.id = auth.uid())
  );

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

alter table public.orders add column if not exists updated_at timestamptz not null default now();
alter table public.orders add column if not exists contact_email text;
alter table public.orders add column if not exists contact_name text;
alter table public.orders add column if not exists service_id uuid references public.services(id) on delete set null;
alter table public.orders add column if not exists brief_summary text not null default '';
alter table public.orders add column if not exists brief_detail jsonb not null default '{}';
alter table public.orders add column if not exists email_verified boolean not null default false;
alter table public.orders add column if not exists claimed_at timestamptz;
alter table public.orders alter column user_id drop not null;

update public.orders
set contact_email = coalesce(contact_email, email, ''),
    contact_name = coalesce(contact_name, split_part(coalesce(email,''), '@', 1), 'Guest'),
    brief_summary = coalesce(brief_summary, note, '');

alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('draft','review','awaiting_payment','in_progress','delivered','cancelled','new','accepted','paid'));

drop policy if exists own_claim on public.orders;
create policy own_claim on public.orders for update to authenticated
  using (
    user_id is null
    and email_verified = true
    and lower(contact_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
  with check (
    user_id = auth.uid()
    and lower(contact_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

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
    and lower(contact_email) = lower(coalesce(auth.jwt() ->> 'email', ''));
  get diagnostics claimed_count = row_count;
  return claimed_count;
end $$;

revoke all on function public.claim_guest_orders() from public;
grant execute on function public.claim_guest_orders() to authenticated;

commit;
