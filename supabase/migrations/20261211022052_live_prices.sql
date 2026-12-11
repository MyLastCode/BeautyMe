-- live_prices.sql — Milestone 4: SerpApi ingest + scheduled refresh support.
-- Everything here is service-role only unless stated otherwise.

-- ───────────── Product / listing bookkeeping ─────────────
-- Google's immersive-product token, used to re-fetch all stores for a product.
alter table public.products add column serp_page_token text;
create index products_serp_product_id_idx on public.products (serp_product_id) where serp_product_id is not null;

-- Consecutive refreshes in which a store did not appear; 3 misses → out of stock.
alter table public.listings add column miss_count int not null default 0;

-- ───────────── SerpApi monthly budget ─────────────
create table public.serpapi_usage (
  month      date primary key,              -- first day of the month (UTC)
  calls      int  not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.serpapi_usage enable row level security;

-- Atomically reserve n calls; false (and nothing reserved) if it would pass the limit.
create or replace function public.serpapi_try_consume(n int, monthly_limit int)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  m date := date_trunc('month', now() at time zone 'utc')::date;
  ok boolean;
begin
  insert into public.serpapi_usage (month, calls) values (m, 0) on conflict (month) do nothing;
  update public.serpapi_usage
     set calls = calls + n, updated_at = now()
   where month = m and calls + n <= monthly_limit
  returning true into ok;
  return coalesce(ok, false);
end $$;

-- ───────────── Query cache (never pay twice for the same search) ─────────────
create table public.search_queries (
  query_norm  text primary key,             -- lower, trimmed, single-spaced
  product_ids uuid[] not null default '{}',
  ingested_at timestamptz not null default now()
);
alter table public.search_queries enable row level security;

-- ───────────── Rate limiting for live searches ─────────────
create table public.ingest_requests (
  id         bigint generated always as identity primary key,
  ip_hash    text not null,
  query_norm text not null,
  created_at timestamptz not null default now()
);
create index ingest_requests_ip_time_idx on public.ingest_requests (ip_hash, created_at desc);
create index ingest_requests_time_idx on public.ingest_requests (created_at desc);
alter table public.ingest_requests enable row level security;

-- ───────────── App secrets (live in Vault; functions only compare) ─────────────
create or replace function public.check_app_secret(secret_name text, candidate text)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from vault.decrypted_secrets
    where name = secret_name and decrypted_secret = candidate and length(candidate) >= 32
  );
$$;

-- ───────────── Matching helper ─────────────
-- Best same-brand product whose name is trigram-similar (spec §5.2 step 3).
create or replace function public.find_similar_product(p_brand text, p_name text, p_min real default 0.6)
returns uuid
language sql stable set search_path = public, extensions as $$
  select p.id
  from public.products p
  where lower(p.brand) = lower(p_brand)
    and similarity(lower(p.name), lower(p_name)) >= p_min
  order by similarity(lower(p.name), lower(p_name)) desc
  limit 1;
$$;

-- ───────────── Refresh queue ─────────────
-- Tracked products with a SerpApi token whose listings are due, stalest first.
create or replace function public.due_products(p_limit int)
returns table (id uuid, brand text, name text, serp_product_id text, serp_page_token text)
language sql stable set search_path = '' as $$
  select p.id, p.brand, p.name, p.serp_product_id, p.serp_page_token
  from public.products p
  left join public.product_variants v on v.product_id = p.id
  left join public.listings l on l.variant_id = v.id
  where p.is_tracked and p.serp_page_token is not null
  group by p.id
  having bool_or(l.id is null)
      or min(l.last_checked_at) is null
      or min(l.last_checked_at + l.check_interval) < now()
  order by min(l.last_checked_at) asc nulls first
  limit p_limit;
$$;

-- ───────────── Search also returns products a live search found ─────────────
-- SECURITY DEFINER so it can read search_queries (not exposed to clients); it
-- only ever returns public catalog rows.
create or replace function public.search_products(q text, max_results int default 24)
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
  order by ts_rank(p.search_vector, websearch_to_tsquery('english', q)) desc,
           word_similarity(q, p.brand || ' ' || p.name) desc
  limit max_results;
$$;

-- ───────────── Grants ─────────────
grant select, insert, update, delete on public.serpapi_usage, public.search_queries, public.ingest_requests to service_role;
grant usage, select on all sequences in schema public to service_role;

revoke execute on function public.serpapi_try_consume(int, int)              from public, anon, authenticated;
revoke execute on function public.check_app_secret(text, text)               from public, anon, authenticated;
revoke execute on function public.find_similar_product(text, text, real)     from public, anon, authenticated;
revoke execute on function public.due_products(int)                          from public, anon, authenticated;
grant  execute on function public.serpapi_try_consume(int, int)              to service_role;
grant  execute on function public.check_app_secret(text, text)               to service_role;
grant  execute on function public.find_similar_product(text, text, real)     to service_role;
grant  execute on function public.due_products(int)                          to service_role;
grant  execute on function public.search_products(text, int)                 to anon, authenticated, service_role;
