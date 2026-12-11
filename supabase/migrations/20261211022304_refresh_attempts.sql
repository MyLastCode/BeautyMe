-- refresh_attempts.sql
-- Record every refresh attempt so a product that keeps failing (expired token,
-- delisted) doesn't sit at the front of the queue burning budget each run.
alter table public.products add column refresh_attempted_at timestamptz;

create or replace function public.due_products(p_limit int)
returns table (id uuid, brand text, name text, serp_product_id text, serp_page_token text)
language sql stable set search_path = '' as $$
  select p.id, p.brand, p.name, p.serp_product_id, p.serp_page_token
  from public.products p
  left join public.product_variants v on v.product_id = p.id
  left join public.listings l on l.variant_id = v.id
  where p.is_tracked and p.serp_page_token is not null
    and (p.refresh_attempted_at is null or p.refresh_attempted_at < now() - interval '6 hours')
  group by p.id
  having bool_or(l.id is null)
      or min(l.last_checked_at) is null
      or min(l.last_checked_at + l.check_interval) < now()
  order by min(l.last_checked_at) asc nulls first
  limit p_limit;
$$;

revoke execute on function public.due_products(int) from public, anon, authenticated;
grant  execute on function public.due_products(int) to service_role;
