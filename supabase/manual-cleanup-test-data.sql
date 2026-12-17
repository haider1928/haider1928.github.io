-- Review this read-only report first. Do not delete Web Development orders by
-- service name alone: legitimate clients can order the same service.
select p.id, p.title, p.order_id, p.amount_usd, p.status, p.created_at
from public.payments p
where lower(trim(p.title)) = lower(trim('FUck u'))
order by p.created_at;

select o.id, o.contact_email, o.contact_name, o.service_name, o.brief_summary, o.status, o.created_at
from public.orders o
where lower(trim(o.service_name)) = 'web development'
order by lower(trim(o.contact_email)), o.created_at;

select p.id, p.order_id, p.title, p.amount_usd, p.status
from public.payments p
join public.orders o on o.id = p.order_id
where lower(trim(o.service_name)) = 'web development'
order by o.created_at, p.created_at;

-- DESTRUCTIVE STEP: the live results include three rows with the same contact
-- and identical brief created within ten seconds, but confirm they are test
-- requests before cleanup. Add only reviewed order IDs, then uncomment and run
-- this transaction separately. Deleting an order cascades its linked payments.
--
-- begin;
-- create temporary table cleanup_order_ids (id uuid primary key) on commit drop;
-- insert into cleanup_order_ids values ('<reviewed-order-uuid>');
-- delete from public.orders where id in (select id from cleanup_order_ids);
-- delete from public.payments where lower(trim(title)) = lower(trim('FUck u'));
-- commit;
