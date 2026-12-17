# Order-centered portal handoff

No migration has been applied and no deployment has been run. This work is on `haider1928-portal-orders`; do not deploy or apply migrations as part of this handoff.

## Migration sequence

1. Verify the existing database baseline (`supabase/setup.sql` and applicable upgrade batches, including `supabase/upgrade-batch-b.sql`) is present; do not reapply baseline scripts blindly.
2. Apply `supabase/migrations/0001_app_shell_chat_storage.sql` if it is not already recorded as applied.
3. Apply `supabase/migrations/0002_order_centered_portals.sql`.

The order migration preserves existing rows, assigns readable IDs in creation order, and normalizes legacy statuses (`new`, `draft`, and the former pre-quote `review` state to `requested`; `paid` to `in_progress`; `delivered` to `completed`). Existing `client_projects` rows are linked only when both the normalized client email and matching order are unique. Unmatched or ambiguous projects remain intact and unlinked. After migration, enumerate them with:

```sql
with order_counts as (
  select lower(trim(contact_email)) as email, count(*) as order_count
  from public.orders
  where contact_email is not null and length(trim(contact_email)) > 0
  group by lower(trim(contact_email))
), project_counts as (
  select lower(trim(client_email)) as email, count(*) as project_count
  from public.client_projects
  where length(trim(client_email)) > 0
  group by lower(trim(client_email))
)
select
  p.id,
  p.title,
  p.client_email,
  coalesce(pc.project_count, 0) as matching_projects,
  coalesce(oc.order_count, 0) as matching_orders,
  case
    when length(trim(coalesce(p.client_email, ''))) = 0 then 'missing client email'
    when coalesce(oc.order_count, 0) = 0 then 'no matching order'
    when oc.order_count > 1 then 'multiple matching orders'
    when pc.project_count > 1 then 'multiple matching projects'
    else 'inspect manually'
  end as reason
from public.client_projects p
left join order_counts oc on oc.email = lower(trim(p.client_email))
left join project_counts pc on pc.email = lower(trim(p.client_email))
where p.order_id is null
order by p.client_email, p.id;
```

Legacy payments keep a null due date rather than receiving an invented date; set real due dates manually where needed. Historical client order requests are preserved but read-only; clients now create and act on orders directly.

## Manual test checklist

- Verify client A cannot read or act on client B's order, roadmap, or payment; try invalid status transitions through both client and admin actions.
- Submit “Get this” with a brief, confirm the second step, double-click submit, and confirm only one order is created. Confirm “Browse packages” opens Services inside the portal.
- Set an admin quote, accept it as the owning client, add a payment, report “I've paid,” then verify it as admin and confirm the paid date appears.
- Test an overdue due payment, a cancellation with no paid payments, and a cancellation with a paid payment; confirm the latter displays “Refunds are reviewed based on work already done” and appears under “Refund to settle.”
- Edit and AI-draft an order roadmap, save it, and verify its demo link, thumbnail, and public visibility on the portfolio.
- Check the admin Today queues, order search/status tabs, payment tabs, client detail/invite dialog, contact-submissions-only Leads, and Catalog tabs.
- Confirm public projects and GitHub artwork still render, and that login/loading screens are unchanged.
