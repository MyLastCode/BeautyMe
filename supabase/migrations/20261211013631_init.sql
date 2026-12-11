-- 0001_init.sql — Glow & Save core schema (docs/build-spec.md §4)
-- Differences from the spec, all hardening:
--   * extensions live in the `extensions` schema (Supabase convention)
--   * functions pin search_path
--   * product_variants unique key treats NULL shade/size as equal
--   * users cannot set profiles.phone_verified (column-level grants)
--   * products.updated_at is maintained by a trigger
--   * indexes on foreign keys that had none

-- Extensions
create extension if not exists pg_trgm with schema extensions;
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- ───────────── Catalog ─────────────
create table public.retailers (
  id            uuid primary key default gen_random_uuid(),
  name          text not null unique,
  domain        text unique,
  logo_url      text,
  affiliate_network text,                         -- 'rakuten' | 'impact' | 'cj' | null
  free_shipping_threshold numeric(10,2),
  created_at    timestamptz not null default now()
);

create table public.products (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique,
  brand         text not null,
  name          text not null,
  category      text not null check (category in ('skincare','makeup','hair','tools','fragrance','nails','body')),
  description   text,
  image_url     text,
  gtin          text,
  serp_product_id text,
  is_tracked    boolean not null default true,
  search_vector tsvector generated always as (
    setweight(to_tsvector('english', coalesce(brand,'')), 'A') ||
    setweight(to_tsvector('english', coalesce(name,'')),  'A') ||
    setweight(to_tsvector('english', coalesce(category,'')), 'C')
  ) stored,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index products_search_idx on public.products using gin (search_vector);
create index products_name_trgm_idx on public.products using gin ((brand || ' ' || name) extensions.gin_trgm_ops);
create unique index products_gtin_idx on public.products (gtin) where gtin is not null;
create index products_category_idx on public.products (category);

create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger products_set_updated_at
before update on public.products
for each row execute function public.set_updated_at();

create table public.product_variants (
  id            uuid primary key default gen_random_uuid(),
  product_id    uuid not null references public.products(id) on delete cascade,
  shade         text,
  size_label    text,
  size_ml       numeric(10,2),
  gtin          text,
  is_default    boolean not null default false,
  unique nulls not distinct (product_id, shade, size_label)
);

-- One retailer's offer for one variant
create table public.listings (
  id              uuid primary key default gen_random_uuid(),
  variant_id      uuid not null references public.product_variants(id) on delete cascade,
  retailer_id     uuid not null references public.retailers(id) on delete cascade,
  url             text not null,
  affiliate_url   text,
  current_price   numeric(10,2),
  list_price      numeric(10,2),
  currency        text not null default 'USD',
  shipping_cost   numeric(10,2),
  in_stock        boolean not null default true,
  source          text not null default 'serpapi',
  external_id     text,
  last_checked_at timestamptz,
  check_interval  interval not null default '6 hours',
  created_at      timestamptz not null default now(),
  unique (retailer_id, variant_id),
  unique (source, external_id)
);
create index listings_variant_idx on public.listings (variant_id);
create index listings_due_idx on public.listings (last_checked_at);

-- Only written when a price actually changes (see trigger)
create table public.price_history (
  id          bigint generated always as identity primary key,
  listing_id  uuid not null references public.listings(id) on delete cascade,
  price       numeric(10,2) not null,
  in_stock    boolean not null,
  recorded_at timestamptz not null default now()
);
create index price_history_listing_time_idx on public.price_history (listing_id, recorded_at desc);

create or replace function public.log_price_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.current_price is not null and (
       tg_op = 'INSERT'
       or new.current_price is distinct from old.current_price
       or new.in_stock is distinct from old.in_stock) then
    insert into public.price_history (listing_id, price, in_stock)
    values (new.id, new.current_price, new.in_stock);
  end if;
  return new;
end $$;

create trigger listings_price_change
after insert or update of current_price, in_stock on public.listings
for each row execute function public.log_price_change();

-- ───────────── Users & alerts ─────────────
create table public.profiles (
  id             uuid primary key references auth.users(id) on delete cascade,
  display_name   text,
  email_opt_in   boolean not null default true,
  phone_e164     text,
  phone_verified boolean not null default false,
  sms_opt_in     boolean not null default false,  -- explicit checkbox; TCPA
  sms_opt_in_at  timestamptz,
  created_at     timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created
after insert on auth.users for each row execute function public.handle_new_user();

create table public.price_alerts (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users(id) on delete cascade,
  variant_id        uuid not null references public.product_variants(id) on delete cascade,
  alert_type        text not null default 'target' check (alert_type in ('target','any_drop')),
  target_price      numeric(10,2),
  min_drop_pct      numeric(5,2) not null default 5,
  notify_email      boolean not null default true,
  notify_sms        boolean not null default false,
  baseline_price    numeric(10,2),
  last_notified_price numeric(10,2),
  last_notified_at  timestamptz,
  is_active         boolean not null default true,
  created_at        timestamptz not null default now(),
  unique (user_id, variant_id),
  check (alert_type = 'any_drop' or target_price is not null)
);
create index price_alerts_active_idx on public.price_alerts (variant_id) where is_active;

create table public.alert_notifications (
  id          bigint generated always as identity primary key,
  alert_id    uuid not null references public.price_alerts(id) on delete cascade,
  channel     text not null check (channel in ('email','sms')),
  price       numeric(10,2) not null,
  listing_id  uuid references public.listings(id),
  provider_id text,
  status      text not null default 'sent',
  error       text,
  sent_at     timestamptz not null default now()
);
create index alert_notifications_alert_idx on public.alert_notifications (alert_id);
create index alert_notifications_listing_idx on public.alert_notifications (listing_id);

create table public.affiliate_clicks (
  id          bigint generated always as identity primary key,
  listing_id  uuid not null references public.listings(id) on delete cascade,
  user_id     uuid references auth.users(id),
  clicked_at  timestamptz not null default now()
);
create index affiliate_clicks_listing_idx on public.affiliate_clicks (listing_id);
create index affiliate_clicks_user_idx on public.affiliate_clicks (user_id);

-- ───────────── Read views ─────────────
create or replace view public.v_variant_best_price with (security_invoker = on) as
select distinct on (l.variant_id)
  l.variant_id, l.id as listing_id, l.retailer_id,
  l.current_price as best_price,
  l.current_price + coalesce(l.shipping_cost, 0) as best_price_with_shipping
from public.listings l
where l.in_stock and l.current_price is not null
order by l.variant_id, l.current_price asc, l.id;

create or replace view public.v_product_summary with (security_invoker = on) as
select p.id, p.slug, p.brand, p.name, p.category, p.image_url,
       min(b.best_price) as lowest_price,
       count(distinct l.retailer_id) as retailer_count,
       max(l.list_price) as highest_list_price
from public.products p
join public.product_variants v on v.product_id = p.id
left join public.v_variant_best_price b on b.variant_id = v.id
left join public.listings l on l.variant_id = v.id and l.in_stock
group by p.id;

create or replace view public.v_variant_90d_low with (security_invoker = on) as
select l.variant_id, min(h.price) as low_90d
from public.price_history h
join public.listings l on l.id = h.listing_id
where h.recorded_at > now() - interval '90 days'
group by l.variant_id;

-- Search RPC (full-text first, trigram fallback for typos)
create or replace function public.search_products(q text, max_results int default 24)
returns setof public.v_product_summary
language sql stable set search_path = public, extensions as $$
  select s.* from public.v_product_summary s
  join public.products p on p.id = s.id
  where p.search_vector @@ websearch_to_tsquery('english', q)
     or (p.brand || ' ' || p.name) % q
  order by ts_rank(p.search_vector, websearch_to_tsquery('english', q)) desc,
           similarity(p.brand || ' ' || p.name, q) desc
  limit max_results;
$$;

-- ───────────── Row Level Security ─────────────
alter table public.retailers           enable row level security;
alter table public.products            enable row level security;
alter table public.product_variants    enable row level security;
alter table public.listings            enable row level security;
alter table public.price_history       enable row level security;
alter table public.profiles            enable row level security;
alter table public.price_alerts        enable row level security;
alter table public.alert_notifications enable row level security;
alter table public.affiliate_clicks    enable row level security;

-- Catalog: public read, writes only via service role (Edge Functions)
create policy "public read" on public.retailers        for select using (true);
create policy "public read" on public.products         for select using (true);
create policy "public read" on public.product_variants for select using (true);
create policy "public read" on public.listings         for select using (true);
create policy "public read" on public.price_history    for select using (true);

-- Profiles: owner only
create policy "own profile read"   on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "own profile update" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Users may edit their preferences but never phone_verified (set server-side after Twilio Verify).
revoke update on public.profiles from anon, authenticated;
grant update (display_name, email_opt_in, phone_e164, sms_opt_in, sms_opt_in_at)
  on public.profiles to authenticated;

-- Alerts: owner CRUD
create policy "own alerts" on public.price_alerts for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Notifications: owner read
create policy "own notifications" on public.alert_notifications for select to authenticated
  using (exists (select 1 from public.price_alerts a
                 where a.id = alert_id and a.user_id = (select auth.uid())));
-- affiliate_clicks: no client policies (inserted server-side only)
