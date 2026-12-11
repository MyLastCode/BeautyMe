-- search_word_similarity.sql
-- Typo tolerance: compare the query against the best-matching *part* of
-- "brand name" (word_similarity) instead of the whole string, so "laniege",
-- "olaplx" or "dyson airwarp" still find their product.
-- Threshold 0.35 is below the <% operator's fixed 0.6 default (which Supabase
-- won't let a function override), so this check scans products. Fine for a
-- catalog in the low thousands; revisit (e.g. a search_terms table) if it grows.
create or replace function public.search_products(q text, max_results int default 24)
returns setof public.v_product_summary
language sql stable
set search_path = public, extensions
as $$
  select s.* from public.v_product_summary s
  join public.products p on p.id = s.id
  where p.search_vector @@ websearch_to_tsquery('english', q)
     or word_similarity(q, p.brand || ' ' || p.name) >= 0.35
  order by ts_rank(p.search_vector, websearch_to_tsquery('english', q)) desc,
           word_similarity(q, p.brand || ' ' || p.name) desc
  limit max_results;
$$;
