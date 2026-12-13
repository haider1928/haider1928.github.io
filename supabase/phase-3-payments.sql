begin;

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  title text not null,
  description text not null default '',
  amount_usd numeric(10,2) not null check (amount_usd > 0),
  status text not null default 'queued' check (status in ('queued','due','paid','refunded')),
  provider text not null default 'manual-payoneer',
  provider_ref text,
  payment_url text,
  due_order int not null default 0,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists payments_order_idx on public.payments(order_id, due_order);
alter table public.payments enable row level security;
revoke all on public.payments from anon;
grant select on public.payments to authenticated;
grant all on public.payments to service_role;

drop policy if exists payments_own_read on public.payments;
create policy payments_own_read on public.payments for select to authenticated
  using (exists (
    select 1
    from public.orders o
    where o.id = payments.order_id
      and o.user_id = auth.uid()
  ));

drop policy if exists payments_admin_all on public.payments;
create policy payments_admin_all on public.payments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop trigger if exists set_updated_at on public.payments;
create trigger set_updated_at before update on public.payments
  for each row execute function public.set_updated_at();

commit;
