-- Catalog products without prices, and smarter refresh priority.
--
-- 1. v_product_summary gains is_priced / price_lookup_failed_at, so pages can
--    tell "we haven't checked prices yet" apart from "out of stock".
-- 2. search_products lists priced products first.
-- 3. due_products refreshes what people care about first: products someone is
--    watching (every 12 h), products people clicked in the last 30 days
--    (every 3 days), then everything else (every 14 days).

create or replace view public.v_product_summary
with (security_invoker = on) as
select
  p.id,
  p.slug,
  p.brand,
  p.name,
  p.category,
  p.image_url,
  min(b.best_price) as lowest_price,
  count(distinct l.retailer_id) as retailer_count,
  max(l.list_price) as highest_list_price,
  (select bl.list_price
     from public.listings bl
     join public.product_variants bv on bv.id = bl.variant_id
    where bv.product_id = p.id and bl.in_stock and bl.current_price is not null
    order by bl.current_price, bl.id
    limit 1) as best_list_price,
  (p.serp_page_token is not null) as is_priced,
  case when p.serp_page_token is null then p.refresh_attempted_at end as price_lookup_failed_at
from public.products p
join public.product_variants v on v.product_id = p.id
left join public.v_variant_best_price b on b.variant_id = v.id
left join public.listings l on l.variant_id = v.id and l.in_stock
group by p.id;

create or replace function public.search_products(q text, max_results integer default 24)
returns setof public.v_product_summary
language sql stable security definer
set search_path = public, extensions
as $$
  select s.* from public.v_product_summary s
  join public.products p on p.id = s.id
  where p.search_vector @@ websearch_to_tsquery('english', q)
     or word_similarity(q, p.brand || ' ' || p.name) >= 0.35
     or p.id = any (
          select unnest(sq.product_ids) from public.search_queries sq
          where sq.query_norm = regexp_replace(lower(btrim(q)), '\s+', ' ', 'g'))
  order by s.is_priced desc,
           ts_rank(p.search_vector, websearch_to_tsquery('english', q)) desc,
           word_similarity(q, p.brand || ' ' || p.name) desc
  limit max_results;
$$;

create or replace function public.due_products(p_limit integer)
returns table(id uuid, brand text, name text, serp_product_id text, serp_page_token text)
language sql stable
set search_path = ''
as $$
  with stats as (
    select
      p.id, p.brand, p.name, p.serp_product_id, p.serp_page_token,
      min(l.last_checked_at) as last_checked,
      exists (
        select 1 from public.price_alerts a
        join public.product_variants av on av.id = a.variant_id
        where av.product_id = p.id and a.is_active
      ) as watched,
      exists (
        select 1 from public.affiliate_clicks c
        join public.listings cl on cl.id = c.listing_id
        join public.product_variants cv on cv.id = cl.variant_id
        where cv.product_id = p.id and c.clicked_at > now() - interval '30 days'
      ) as popular
    from public.products p
    left join public.product_variants v on v.product_id = p.id
    left join public.listings l on l.variant_id = v.id
    where p.is_tracked and p.serp_page_token is not null
      and (p.refresh_attempted_at is null or p.refresh_attempted_at < now() - interval '6 hours')
    group by p.id
  )
  select s.id, s.brand, s.name, s.serp_product_id, s.serp_page_token
  from stats s
  where s.last_checked is null
     or (s.watched and s.last_checked < now() - interval '12 hours')
     or (s.popular and s.last_checked < now() - interval '3 days')
     or s.last_checked < now() - interval '14 days'
  order by s.watched desc, s.popular desc, s.last_checked asc nulls first
  limit p_limit;
$$;

-- create or replace keeps existing grants; restate them so a fresh database matches.
revoke execute on function public.due_products(integer) from public, anon, authenticated;
grant execute on function public.due_products(integer) to service_role;
grant execute on function public.search_products(text, integer) to anon, authenticated;
