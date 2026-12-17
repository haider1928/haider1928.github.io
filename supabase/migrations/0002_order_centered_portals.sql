begin;

create sequence if not exists public.orders_order_number_seq;
alter table public.orders add column if not exists order_number bigint;

with numbered_orders as (
  select id, row_number() over (order by created_at, id) as row_number
  from public.orders
  where order_number is null
)
update public.orders as orders
set order_number = 1000 + numbered_orders.row_number
from numbered_orders
where orders.id = numbered_orders.id;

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
alter table public.orders
  add column if not exists display_id text generated always as ('HM-' || order_number) stored,
  add column if not exists refund_to_settle boolean not null default false;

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
  check (status in (
    'requested','quoted','accepted','awaiting_payment','in_progress',
    'review','completed','cancelled'
  ));

alter table public.client_projects
  add column if not exists order_id uuid references public.orders(id) on delete set null;

with unique_projects as (
  select lower(trim(client_email)) as email
  from public.client_projects
  where order_id is null
  group by lower(trim(client_email))
  having count(*) = 1
), unique_orders as (
  select lower(trim(contact_email)) as email, min(id::text)::uuid as order_id
  from public.orders
  where contact_email is not null and length(trim(contact_email)) > 0
  group by lower(trim(contact_email))
  having count(*) = 1
)
update public.client_projects as projects
set order_id = orders.order_id
from unique_projects, unique_orders as orders
where projects.order_id is null
  and length(trim(projects.client_email)) > 0
  and lower(trim(projects.client_email)) = unique_projects.email
  and unique_projects.email = orders.email;

create unique index if not exists client_projects_one_per_order_idx
  on public.client_projects(order_id) where order_id is not null;

alter table public.payments add column if not exists due_date date;
alter table public.payments add column if not exists was_refunded boolean not null default false;
alter table public.payments drop constraint if exists payments_status_check;
update public.payments
set was_refunded = (status = 'refunded'),
    status = case
      when status in ('queued', 'refunded') then case when status = 'refunded' then 'paid' else 'due' end
      else status
    end;
alter table public.payments alter column status set default 'due';
alter table public.payments add constraint payments_status_check
  check (status in ('due','to_verify','paid'));

create or replace function public.is_allowed_order_transition(current_status text, next_status text)
returns boolean
language sql immutable set search_path = '' as $$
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
      select 1 from public.payments
      where order_id = old.id and status = 'paid'
    );
  end if;

  return new;
end $$;
drop trigger if exists enforce_order_transition on public.orders;
create trigger enforce_order_transition before update of status on public.orders
  for each row execute function public.enforce_order_transition();

alter table public.orders enable row level security;
alter table public.client_projects enable row level security;
alter table public.payments enable row level security;
revoke all on public.orders, public.client_projects, public.payments from anon;
grant select, insert, update, delete on public.orders, public.client_projects, public.payments to authenticated;
grant all on public.orders, public.client_projects, public.payments to service_role;

drop policy if exists own_read on public.orders;
drop policy if exists own_insert on public.orders;
drop policy if exists own_claim on public.orders;
drop policy if exists orders_own_claim on public.orders;
drop policy if exists admin_all on public.orders;
drop policy if exists orders_own_read on public.orders;
drop policy if exists orders_admin_all on public.orders;
create policy orders_own_read on public.orders for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy orders_admin_all on public.orders for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists admin_all on public.client_projects;
drop policy if exists own_read on public.client_projects;
drop policy if exists client_projects_own_read on public.client_projects;
drop policy if exists client_projects_admin_all on public.client_projects;
create policy client_projects_own_read on public.client_projects for select to authenticated
  using (exists (
    select 1 from public.orders
    where orders.id = client_projects.order_id and orders.user_id = auth.uid()
  ));
create policy client_projects_admin_all on public.client_projects for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists payments_own_read on public.payments;
drop policy if exists payments_admin_all on public.payments;
create policy payments_own_read on public.payments for select to authenticated
  using (exists (
    select 1 from public.orders
    where orders.id = payments.order_id and orders.user_id = auth.uid()
  ));
create policy payments_admin_all on public.payments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists client_order_requests_own_read on public.client_order_requests;
drop policy if exists client_order_requests_admin_all on public.client_order_requests;
revoke insert, update, delete on public.client_order_requests from authenticated;
grant select on public.client_order_requests to authenticated;
create policy client_order_requests_own_read on public.client_order_requests for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy client_order_requests_admin_all on public.client_order_requests for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop trigger if exists set_updated_at on public.client_projects;
create trigger set_updated_at before update on public.client_projects
  for each row execute function public.set_updated_at();
drop trigger if exists set_updated_at on public.payments;
create trigger set_updated_at before update on public.payments
  for each row execute function public.set_updated_at();

commit;
