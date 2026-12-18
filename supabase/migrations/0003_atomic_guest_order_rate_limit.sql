create table if not exists public.guest_order_rate_limits (
  ip_hash text primary key check (ip_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz not null default now(),
  request_count smallint not null default 1 check (request_count between 1 and 3)
);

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
