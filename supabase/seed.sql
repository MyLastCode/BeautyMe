-- seed.sql — sample catalog so pages work before SerpApi is connected.
-- Safe to re-run: every insert skips rows that already exist.
-- Prices are illustrative, not real quotes. Listings use source = 'manual'.

-- ───────────── Retailers ─────────────
insert into public.retailers (name, domain, free_shipping_threshold) values
  ('Ulta Beauty', 'ulta.com',      35),
  ('Sephora',     'sephora.com',   35),
  ('Amazon',      'amazon.com',    35),
  ('Target',      'target.com',    35),
  ('Walmart',     'walmart.com',   35),
  ('Nordstrom',   'nordstrom.com', 0)
on conflict (name) do nothing;

-- ───────────── Products ─────────────
insert into public.products (slug, brand, name, category, description) values
  ('laneige-lip-sleeping-mask', 'Laneige', 'Lip Sleeping Mask', 'skincare',
   'An overnight lip mask with berry fruit complex and hyaluronic acid that softens and hydrates lips while you sleep.'),
  ('dyson-airwrap-multi-styler', 'Dyson', 'Airwrap Multi-Styler Complete Long', 'tools',
   'Curls, waves, smooths and dries with air instead of extreme heat. Includes six attachments for long hair.'),
  ('olaplex-no-3-hair-perfector', 'Olaplex', 'No.3 Hair Perfector', 'hair',
   'A weekly at-home bond-building treatment that strengthens damaged, broken hair.'),
  ('rare-beauty-soft-pinch-liquid-blush', 'Rare Beauty', 'Soft Pinch Liquid Blush', 'makeup',
   'A weightless, long-lasting liquid blush that blends and builds beautifully for a soft, healthy flush.'),
  ('cerave-moisturizing-cream', 'CeraVe', 'Moisturizing Cream', 'skincare',
   'A rich, non-greasy cream with three essential ceramides and hyaluronic acid for dry to very dry skin.'),
  ('sol-de-janeiro-cheirosa-62-perfume-mist', 'Sol de Janeiro', 'Cheirosa 62 Perfume Mist', 'fragrance',
   'A hair and body mist with notes of pistachio, salted caramel and vanilla.'),
  ('olive-june-nail-polish', 'Olive & June', 'Nail Polish', 'nails',
   'A long-wearing, chip-resistant polish made without the nasties, in a wide range of shades.'),
  ('the-ordinary-niacinamide-10-zinc-1', 'The Ordinary', 'Niacinamide 10% + Zinc 1%', 'skincare',
   'A high-strength vitamin and mineral serum that targets blemishes and visible shine.'),
  ('sol-de-janeiro-brazilian-bum-bum-cream', 'Sol de Janeiro', 'Brazilian Bum Bum Cream', 'body',
   'A fast-absorbing body cream with cupuaçu butter, coconut oil and açaí, in the signature Cheirosa 62 scent.'),
  ('charlotte-tilbury-matte-revolution-lipstick', 'Charlotte Tilbury', 'Matte Revolution Lipstick', 'makeup',
   'A long-wearing matte lipstick with a hydrating, blurring finish.')
on conflict (slug) do nothing;

-- ───────────── Variants ─────────────
insert into public.product_variants (product_id, shade, size_label, size_ml, is_default)
select p.id, v.shade, v.size_label, v.size_ml, v.is_default
from (values
  ('laneige-lip-sleeping-mask',                   'Berry',          '20 g / 0.7 oz',    20.0, true),
  ('laneige-lip-sleeping-mask',                   'Vanilla',        '20 g / 0.7 oz',    20.0, false),
  ('dyson-airwrap-multi-styler',                  'Nickel/Copper',  null,               null, true),
  ('olaplex-no-3-hair-perfector',                 null,             '100 ml / 3.3 oz', 100.0, true),
  ('olaplex-no-3-hair-perfector',                 null,             '250 ml / 8.5 oz', 250.0, false),
  ('rare-beauty-soft-pinch-liquid-blush',         'Joy',            '7.5 ml',            7.5, true),
  ('rare-beauty-soft-pinch-liquid-blush',         'Hope',           '7.5 ml',            7.5, false),
  ('cerave-moisturizing-cream',                   null,             '16 oz',           473.2, true),
  ('cerave-moisturizing-cream',                   null,             '19 oz',           561.9, false),
  ('sol-de-janeiro-cheirosa-62-perfume-mist',     null,             '90 ml / 3.0 oz',   90.0, true),
  ('olive-june-nail-polish',                      'Poppy',          '0.27 oz',           8.0, true),
  ('the-ordinary-niacinamide-10-zinc-1',          null,             '30 ml',            30.0, true),
  ('sol-de-janeiro-brazilian-bum-bum-cream',      null,             '240 ml / 8.1 oz', 240.0, true),
  ('charlotte-tilbury-matte-revolution-lipstick', 'Pillow Talk',    '3.5 g',            null, true)
) as v(slug, shade, size_label, size_ml, is_default)
join public.products p on p.slug = v.slug
on conflict do nothing;

-- ───────────── Listings ─────────────
-- The listings_price_change trigger writes the first price_history row for each.
insert into public.listings
  (variant_id, retailer_id, url, current_price, list_price, shipping_cost, in_stock, source, last_checked_at)
select pv.id, r.id,
       'https://www.' || r.domain || '/search?q=' || replace(p.brand || ' ' || p.name, ' ', '+'),
       l.price, l.list_price, l.shipping, l.in_stock, 'manual', now() - interval '2 hours'
from (values
  -- slug, shade, size_label, retailer, price, list_price, shipping, in_stock
  ('laneige-lip-sleeping-mask', 'Berry', '20 g / 0.7 oz', 'Ulta Beauty', 18.00, 24.00, 0.00, true),
  ('laneige-lip-sleeping-mask', 'Berry', '20 g / 0.7 oz', 'Sephora',     24.00, null,  0.00, true),
  ('laneige-lip-sleeping-mask', 'Berry', '20 g / 0.7 oz', 'Amazon',      19.50, 24.00, 0.00, true),
  ('laneige-lip-sleeping-mask', 'Berry', '20 g / 0.7 oz', 'Target',      22.00, 24.00, 5.99, true),
  ('laneige-lip-sleeping-mask', 'Berry', '20 g / 0.7 oz', 'Nordstrom',   24.00, null,  0.00, false),
  ('laneige-lip-sleeping-mask', 'Vanilla', '20 g / 0.7 oz', 'Sephora',   24.00, null,  0.00, true),
  ('laneige-lip-sleeping-mask', 'Vanilla', '20 g / 0.7 oz', 'Amazon',    21.00, 24.00, 0.00, true),

  ('dyson-airwrap-multi-styler', 'Nickel/Copper', null, 'Ulta Beauty', 599.99, null,   0.00, true),
  ('dyson-airwrap-multi-styler', 'Nickel/Copper', null, 'Sephora',     599.99, null,   0.00, true),
  ('dyson-airwrap-multi-styler', 'Nickel/Copper', null, 'Amazon',      479.99, 599.99, 0.00, true),
  ('dyson-airwrap-multi-styler', 'Nickel/Copper', null, 'Nordstrom',   549.99, 599.99, 0.00, true),

  ('olaplex-no-3-hair-perfector', null, '100 ml / 3.3 oz', 'Ulta Beauty', 30.00, null,  0.00, true),
  ('olaplex-no-3-hair-perfector', null, '100 ml / 3.3 oz', 'Sephora',     30.00, null,  0.00, true),
  ('olaplex-no-3-hair-perfector', null, '100 ml / 3.3 oz', 'Amazon',      22.40, 30.00, 0.00, true),
  ('olaplex-no-3-hair-perfector', null, '100 ml / 3.3 oz', 'Target',      26.00, 30.00, 0.00, true),
  ('olaplex-no-3-hair-perfector', null, '100 ml / 3.3 oz', 'Walmart',     24.97, 30.00, 0.00, true),
  ('olaplex-no-3-hair-perfector', null, '250 ml / 8.5 oz', 'Ulta Beauty', 58.00, null,  0.00, true),
  ('olaplex-no-3-hair-perfector', null, '250 ml / 8.5 oz', 'Amazon',      49.00, 58.00, 0.00, true),

  ('rare-beauty-soft-pinch-liquid-blush', 'Joy',  '7.5 ml', 'Sephora',   23.00, null,  0.00, true),
  ('rare-beauty-soft-pinch-liquid-blush', 'Joy',  '7.5 ml', 'Ulta Beauty', 19.20, 23.00, 0.00, true),
  ('rare-beauty-soft-pinch-liquid-blush', 'Joy',  '7.5 ml', 'Nordstrom', 23.00, null,  0.00, true),
  ('rare-beauty-soft-pinch-liquid-blush', 'Hope', '7.5 ml', 'Sephora',   23.00, null,  0.00, true),

  ('cerave-moisturizing-cream', null, '16 oz', 'Ulta Beauty', 19.99, null,  0.00, true),
  ('cerave-moisturizing-cream', null, '16 oz', 'Amazon',      14.97, 19.99, 0.00, true),
  ('cerave-moisturizing-cream', null, '16 oz', 'Target',      16.49, 19.99, 0.00, true),
  ('cerave-moisturizing-cream', null, '16 oz', 'Walmart',     15.48, 19.99, 0.00, true),
  ('cerave-moisturizing-cream', null, '19 oz', 'Amazon',      18.99, 22.99, 0.00, true),
  ('cerave-moisturizing-cream', null, '19 oz', 'Walmart',     19.47, 22.99, 0.00, true),

  ('sol-de-janeiro-cheirosa-62-perfume-mist', null, '90 ml / 3.0 oz', 'Sephora',     38.00, null,  0.00, true),
  ('sol-de-janeiro-cheirosa-62-perfume-mist', null, '90 ml / 3.0 oz', 'Ulta Beauty', 28.80, 38.00, 0.00, true),
  ('sol-de-janeiro-cheirosa-62-perfume-mist', null, '90 ml / 3.0 oz', 'Amazon',      34.00, 38.00, 0.00, true),
  ('sol-de-janeiro-cheirosa-62-perfume-mist', null, '90 ml / 3.0 oz', 'Nordstrom',   38.00, null,  0.00, true),

  ('olive-june-nail-polish', 'Poppy', '0.27 oz', 'Target',  8.50, 10.00, 0.00, true),
  ('olive-june-nail-polish', 'Poppy', '0.27 oz', 'Amazon', 10.00, null,  0.00, true),
  ('olive-june-nail-polish', 'Poppy', '0.27 oz', 'Walmart', 9.48, 10.00, 0.00, true),

  ('the-ordinary-niacinamide-10-zinc-1', null, '30 ml', 'Ulta Beauty', 6.00, null, 0.00, true),
  ('the-ordinary-niacinamide-10-zinc-1', null, '30 ml', 'Sephora',     6.00, null, 0.00, true),
  ('the-ordinary-niacinamide-10-zinc-1', null, '30 ml', 'Amazon',      7.20, null, 0.00, true),
  ('the-ordinary-niacinamide-10-zinc-1', null, '30 ml', 'Target',      6.00, null, 5.99, true),

  ('sol-de-janeiro-brazilian-bum-bum-cream', null, '240 ml / 8.1 oz', 'Sephora',     48.00, null,  0.00, true),
  ('sol-de-janeiro-brazilian-bum-bum-cream', null, '240 ml / 8.1 oz', 'Ulta Beauty', 38.40, 48.00, 0.00, true),
  ('sol-de-janeiro-brazilian-bum-bum-cream', null, '240 ml / 8.1 oz', 'Amazon',      45.00, 48.00, 0.00, true),
  ('sol-de-janeiro-brazilian-bum-bum-cream', null, '240 ml / 8.1 oz', 'Target',      48.00, null,  0.00, true),

  ('charlotte-tilbury-matte-revolution-lipstick', 'Pillow Talk', '3.5 g', 'Sephora',   35.00, null, 0.00, true),
  ('charlotte-tilbury-matte-revolution-lipstick', 'Pillow Talk', '3.5 g', 'Nordstrom', 35.00, null, 0.00, true),
  ('charlotte-tilbury-matte-revolution-lipstick', 'Pillow Talk', '3.5 g', 'Amazon',    33.25, 35.00, 0.00, true)
) as l(slug, shade, size_label, retailer, price, list_price, shipping, in_stock)
join public.products p on p.slug = l.slug
join public.product_variants pv
  on pv.product_id = p.id
 and pv.shade is not distinct from l.shade
 and pv.size_label is not distinct from l.size_label
join public.retailers r on r.name = l.retailer
on conflict (retailer_id, variant_id) do nothing;

-- ───────────── Backdated price history ─────────────
-- Four earlier price points per listing over the last ~150 days, so charts
-- and the 90-day-low badge have something to show. Only added once.
insert into public.price_history (listing_id, price, in_stock, recorded_at)
select l.id,
       round(coalesce(l.list_price, l.current_price) * pts.factor, 2),
       true,
       now() - pts.ago
from public.listings l
cross join (values
  (interval '150 days', 1.00),
  (interval '100 days', 0.95),
  (interval '60 days',  1.00),
  (interval '25 days',  0.92)
) as pts(ago, factor)
where l.source = 'manual'
  and not exists (
    select 1 from public.price_history h
    where h.listing_id = l.id and h.recorded_at < now() - interval '1 day'
  );
