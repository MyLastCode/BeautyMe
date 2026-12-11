-- summary_best_list_price.sql
-- v_product_summary.highest_list_price can come from a different variant (or
-- store) than lowest_price, which overstates discounts (e.g. 16 oz price vs
-- 19 oz list price). Add best_list_price: the list price of the very listing
-- that holds lowest_price, so "% off" is always like-for-like.
-- (New column goes last, as CREATE OR REPLACE VIEW requires.)
create or replace view public.v_product_summary with (security_invoker = on) as
select p.id, p.slug, p.brand, p.name, p.category, p.image_url,
       min(b.best_price) as lowest_price,
       count(distinct l.retailer_id) as retailer_count,
       max(l.list_price) as highest_list_price,
       (select bl.list_price
          from public.listings bl
          join public.product_variants bv on bv.id = bl.variant_id
         where bv.product_id = p.id and bl.in_stock and bl.current_price is not null
         order by bl.current_price, bl.id
         limit 1) as best_list_price
from public.products p
join public.product_variants v on v.product_id = p.id
left join public.v_variant_best_price b on b.variant_id = v.id
left join public.listings l on l.variant_id = v.id and l.in_stock
group by p.id;
