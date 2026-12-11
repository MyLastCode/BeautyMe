-- Every photo Google Shopping lists for a product, in Google's order.
-- The site picks the cleanest one (white background) to show; image_url stays the fallback.
alter table public.products
  add column if not exists image_candidates text[] not null default '{}';

comment on column public.products.image_candidates is
  'All product photo URLs from the latest SerpApi immersive product lookup, best-ranked first.';
