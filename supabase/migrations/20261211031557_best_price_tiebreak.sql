-- When stores tie on price, prefer the cheaper shipping (matches the product page order).
create or replace view public.v_variant_best_price with (security_invoker = on) as
select distinct on (l.variant_id)
  l.variant_id, l.id as listing_id, l.retailer_id,
  l.current_price as best_price,
  l.current_price + coalesce(l.shipping_cost, 0) as best_price_with_shipping
from public.listings l
where l.in_stock and l.current_price is not null
order by l.variant_id, l.current_price asc, coalesce(l.shipping_cost, 0) asc, l.id;
