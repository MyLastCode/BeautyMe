# Handover 1 — Build Spec: Beauty Price Comparison App

> **For:** the developer or coding assistant (e.g. Claude Code / Copilot in VS Code) building the app.
> **Goal:** a website where users search for beauty products and tools, compare prices across retailers, see price history, and get email or text alerts when a price drops.
> **Working name:** *Glow & Save* (placeholder; change freely).

---

## 1. Tech stack

| Layer | Choice |
|---|---|
| Framework | **Next.js 15 (App Router) + TypeScript** |
| Styling | Tailwind CSS (design tokens in §9; layout comes from Handover 2 / Figma) |
| Database, auth, cron | **Supabase** — a **new, dedicated project** (separate from the owner's other Supabase project) |
| Server jobs | Supabase **Edge Functions** (Deno), scheduled with **pg_cron + pg_net** |
| Price data | **SerpApi – Google Shopping engine** to start; affiliate feeds (Rakuten / Impact / CJ) added later behind the same adapter interface |
| Email | **Resend** |
| SMS | **Twilio** (US sending requires A2P 10DLC registration) |
| Charts | Recharts |
| Hosting | Vercel |

---

## 2. How the app works (data flow)

```
                ┌───────────────────────── every 6 hours (pg_cron) ─────────────────────────┐
                ▼                                                                            │
   Edge Function: fetch-prices                                                               │
     1. select listings that are due for a check                                             │
     2. call SerpApi for each product (batched)                                              │
     3. normalize → upsert listings (current_price, in_stock, last_checked_at)               │
     4. DB trigger writes price_history ONLY when the price changed                          │
     5. invoke check-alerts                                                                  │
                │                                                                            │
                ▼                                                                            │
   Edge Function: check-alerts                                                               │
     1. join active price_alerts with v_product_best_price                                   │
     2. find alerts where best_price <= target (or dropped ≥ threshold)                      │
     3. skip if already notified at this price / within 24h                                  │
     4. send via Resend (email) / Twilio (SMS) → log in alert_notifications                  │
                                                                                             │
   Website (Next.js)                                                                         │
     • Search  → Postgres full-text + trigram search on products (FAST, no API cost)         │
     • No results → server route calls Edge Function search-and-ingest (live SerpApi call), │
                    saves new products and listings, returns them → they join the cron cycle ┘
     • Product page → reads listings + price_history from Supabase
     • Watchlist / alerts → users CRUD their own rows (RLS-protected)
```

**Rule:** the browser **never** calls SerpApi, Resend or Twilio directly. All API keys live only in Edge Function secrets and server-side environment variables.

---

## 3. Project structure

```
glow-and-save/
├─ app/
│  ├─ layout.tsx                 # fonts, theme, header/footer
│  ├─ page.tsx                   # Home (bento: search hero, deals, trending, categories)
│  ├─ search/page.tsx            # Search results
│  ├─ product/[slug]/page.tsx    # Product detail (bento: price table, chart, alert tile)
│  ├─ watchlist/page.tsx         # User's alerts (auth required)
│  ├─ settings/page.tsx          # Email/SMS preferences, phone verify
│  ├─ auth/callback/route.ts     # Supabase magic-link / OAuth callback
│  ├─ go/[listingId]/route.ts    # Affiliate redirect + click logging
│  ├─ disclosure/page.tsx        # FTC affiliate disclosure
│  └─ api/
│     ├─ search/route.ts         # DB search; falls back to search-and-ingest
│     └─ alerts/route.ts         # create/update/delete alerts (server-side validation)
├─ components/
│  ├─ bento/                     # BentoGrid, BentoTile (size variants)
│  ├─ product/                   # PriceTable, PriceChart, RetailerRow, VariantPicker
│  ├─ alerts/                    # AlertForm, AlertCard
│  └─ ui/                        # Button, Input, Badge, Modal
├─ lib/
│  ├─ supabase/client.ts         # browser client (@supabase/ssr)
│  ├─ supabase/server.ts         # server client (cookies)
│  ├─ format.ts                  # money / percent helpers
│  └─ types.ts                   # generated DB types (supabase gen types)
├─ supabase/
│  ├─ migrations/0001_init.sql   # schema in §4
│  ├─ migrations/0002_cron.sql   # schedules in §6
│  └─ functions/
│     ├─ _shared/                # supabaseAdmin.ts, serpapi.ts, normalize.ts, match.ts
│     ├─ fetch-prices/index.ts
│     ├─ search-and-ingest/index.ts
│     ├─ check-alerts/index.ts
│     └─ twilio-inbound/index.ts # handles STOP/START replies
└─ .env.local
```

---

## 4. Database schema (`supabase/migrations/0001_init.sql`)

```sql
-- Extensions
create extension if not exists pg_trgm;
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- ───────────── Catalog ─────────────
create table public.retailers (
  id            uuid primary key default gen_random_uuid(),
  name          text not null unique,             -- "Ulta Beauty"
  domain        text unique,                      -- "ulta.com"
  logo_url      text,
  affiliate_network text,                         -- 'rakuten' | 'impact' | 'cj' | null
  free_shipping_threshold numeric(10,2),
  created_at    timestamptz not null default now()
);

create table public.products (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique,             -- "laneige-lip-sleeping-mask"
  brand         text not null,
  name          text not null,
  category      text not null,                    -- 'skincare' | 'makeup' | 'hair' | 'tools' | 'fragrance' | 'nails' | 'body'
  description   text,
  image_url     text,
  gtin          text,                             -- UPC/EAN when known
  serp_product_id text,                           -- SerpApi/Google product id for re-fetching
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
create index products_name_trgm_idx on public.products using gin ((brand || ' ' || name) gin_trgm_ops);
create unique index products_gtin_idx on public.products (gtin) where gtin is not null;

create table public.product_variants (
  id            uuid primary key default gen_random_uuid(),
  product_id    uuid not null references public.products(id) on delete cascade,
  shade         text,                             -- "Berry"
  size_label    text,                             -- "20 g / 0.7 oz"
  size_ml       numeric(10,2),                    -- normalized for matching/unit price
  gtin          text,
  is_default    boolean not null default false,
  unique (product_id, shade, size_label)
);

-- One retailer's offer for one variant
create table public.listings (
  id              uuid primary key default gen_random_uuid(),
  variant_id      uuid not null references public.product_variants(id) on delete cascade,
  retailer_id     uuid not null references public.retailers(id) on delete cascade,
  url             text not null,
  affiliate_url   text,
  current_price   numeric(10,2),
  list_price      numeric(10,2),                  -- "was" price if retailer shows one
  currency        text not null default 'USD',
  shipping_cost   numeric(10,2),
  in_stock        boolean not null default true,
  source          text not null default 'serpapi',-- 'serpapi' | 'rakuten' | 'impact' | 'manual'
  external_id     text,                           -- id from the source, for upserts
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
language plpgsql as $$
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
  phone_e164     text,                            -- "+15551234567"
  phone_verified boolean not null default false,
  sms_opt_in     boolean not null default false,  -- explicit checkbox; TCPA
  sms_opt_in_at  timestamptz,
  created_at     timestamptz not null default now()
);

-- auto-create profile on signup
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
  target_price      numeric(10,2),                -- required when alert_type = 'target'
  min_drop_pct      numeric(5,2) not null default 5,
  notify_email      boolean not null default true,
  notify_sms        boolean not null default false,
  baseline_price    numeric(10,2),                -- best price when alert was created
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
  provider_id text,                               -- Resend / Twilio message id
  status      text not null default 'sent',       -- 'sent' | 'failed'
  error       text,
  sent_at     timestamptz not null default now()
);

create table public.affiliate_clicks (
  id          bigint generated always as identity primary key,
  listing_id  uuid not null references public.listings(id) on delete cascade,
  user_id     uuid references auth.users(id),
  clicked_at  timestamptz not null default now()
);

-- ───────────── Read views ─────────────
-- Best current in-stock price per variant
create or replace view public.v_variant_best_price with (security_invoker = on) as
select distinct on (l.variant_id)
  l.variant_id, l.id as listing_id, l.retailer_id,
  l.current_price as best_price,
  l.current_price + coalesce(l.shipping_cost, 0) as best_price_with_shipping
from public.listings l
where l.in_stock and l.current_price is not null
order by l.variant_id, l.current_price asc;

-- Per-product summary used by cards / search results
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

-- 90-day low per variant ("lowest in 90 days" badge)
create or replace view public.v_variant_90d_low with (security_invoker = on) as
select l.variant_id, min(h.price) as low_90d
from public.price_history h
join public.listings l on l.id = h.listing_id
where h.recorded_at > now() - interval '90 days'
group by l.variant_id;

-- Search RPC (full-text first, trigram fallback for typos)
create or replace function public.search_products(q text, max_results int default 24)
returns setof public.v_product_summary
language sql stable as $$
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
create policy "own profile read"   on public.profiles for select using ((select auth.uid()) = id);
create policy "own profile update" on public.profiles for update using ((select auth.uid()) = id);

-- Alerts: owner CRUD
create policy "own alerts" on public.price_alerts for all
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Notifications: owner read
create policy "own notifications" on public.alert_notifications for select
  using (exists (select 1 from public.price_alerts a
                 where a.id = alert_id and a.user_id = (select auth.uid())));
-- affiliate_clicks: no client policies (inserted server-side only)
```

> Note: users must not be able to set `phone_verified` themselves. Do phone verification in a server route with the service role key, or add a column-level `revoke update (phone_verified) on public.profiles from authenticated;`.

---

## 5. Edge Functions

### Secrets (`supabase secrets set ...`)
```
SERPAPI_KEY=
RESEND_API_KEY=
RESEND_FROM="Glow & Save <alerts@yourdomain.com>"
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_FROM_NUMBER=          # or TWILIO_MESSAGING_SERVICE_SID
SITE_URL=https://yourdomain.com
CRON_SECRET=                 # shared secret checked by cron-invoked functions
```
`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are available automatically inside Edge Functions.

### 5.1 `_shared/serpapi.ts` — source adapter
All price sources implement one interface, so affiliate feeds can be added later without touching the rest:

```ts
export interface NormalizedOffer {
  source: 'serpapi' | 'rakuten' | 'impact' | 'cj';
  externalId: string;        // stable id from the source
  title: string;
  brand?: string;
  retailerName: string;      // SerpApi: result.source
  retailerDomain?: string;
  url: string;
  price: number;             // SerpApi: result.extracted_price
  listPrice?: number;        // SerpApi: result.extracted_old_price (when present)
  shipping?: number;
  inStock: boolean;
  imageUrl?: string;         // SerpApi: result.thumbnail
  gtin?: string;
  serpProductId?: string;    // SerpApi: result.product_id
}

export async function searchShopping(query: string): Promise<NormalizedOffer[]> {
  const params = new URLSearchParams({
    engine: 'google_shopping',
    q: query,
    gl: 'us', hl: 'en',
    api_key: Deno.env.get('SERPAPI_KEY')!,
  });
  const res = await fetch(`https://serpapi.com/search.json?${params}`);
  if (!res.ok) throw new Error(`SerpApi ${res.status}`);
  const json = await res.json();
  return (json.shopping_results ?? []).map(toOffer).filter(Boolean);
}
```
> Check field names against SerpApi's current Google Shopping docs before relying on them. To get **all sellers for one product**, use the Google Product / Immersive Product endpoint with the stored `serp_product_id`.

### 5.2 `_shared/match.ts` — product matching
Order of precedence:
1. **GTIN match** → existing variant.
2. **Normalized key** match: `lower(brand) + normalized name + size_ml + shade` (strip "®", "™", punctuation, filler words like "new", "full size"; convert oz↔ml where 1 fl oz = 29.5735 ml).
3. **Trigram similarity ≥ 0.6** on `brand || ' ' || name` (via RPC) **and** same brand → match.
4. Otherwise → create a new product + default variant (`is_tracked = true`).
5. Optional later: an LLM yes/no check for 0.45–0.6 similarity, plus an admin review queue.

### 5.3 `fetch-prices` (cron, every 6h)
```
1. Verify header x-cron-secret === CRON_SECRET.
2. Select tracked products whose listings are due:
     last_checked_at is null or last_checked_at < now() - check_interval
   ordered by oldest first, limit 50 per run (stay within SerpApi quota + function timeout).
3. For each product: offers = serpapi product/search call.
4. For each offer: upsert retailer (by domain/name) → match variant → upsert listing
   on (source, external_id) with current_price, list_price, in_stock, last_checked_at = now().
   (The DB trigger writes price_history only when the price or stock changed.)
5. Listings not returned this run: leave the price, but set in_stock=false after 3 misses (optional).
6. Invoke check-alerts (fetch to /functions/v1/check-alerts with CRON_SECRET).
7. Return { productsChecked, listingsUpdated, errors }.
```

### 5.4 `search-and-ingest` (on-demand)
Called by `app/api/search/route.ts` **only** when DB search returns fewer than 3 results.
```
1. Rate-limit by IP/user (e.g. 10/min) so visitors can't run up API costs.
2. offers = searchShopping(query)
3. Group offers by matched product (match.ts), upsert products/variants/listings.
4. Return v_product_summary rows for the affected product ids.
```

### 5.5 `check-alerts`
```sql
-- candidate alerts (run via RPC or a query in the function)
select a.*, b.best_price, b.listing_id, p.name, p.brand, p.slug, pr.email_opt_in,
       pr.sms_opt_in, pr.phone_e164, pr.phone_verified, u.email
from price_alerts a
join v_variant_best_price b on b.variant_id = a.variant_id
join product_variants v on v.id = a.variant_id
join products p on p.id = v.product_id
join profiles pr on pr.id = a.user_id
join auth.users u on u.id = a.user_id
where a.is_active
  and (
    (a.alert_type = 'target'   and b.best_price <= a.target_price)
 or (a.alert_type = 'any_drop' and b.best_price <= coalesce(a.last_notified_price, a.baseline_price)
                                                * (1 - a.min_drop_pct / 100))
  )
  and (a.last_notified_price is null or b.best_price < a.last_notified_price)
  and (a.last_notified_at   is null or a.last_notified_at < now() - interval '24 hours');
```
For each row:
- **Email** if `notify_email and email_opt_in` → Resend `POST https://api.resend.com/emails` with product image, old → new price, retailer, a **Buy** button (`SITE_URL/go/{listing_id}`), "Manage alerts" and **Unsubscribe** links (CAN-SPAM).
- **SMS** if `notify_sms and sms_opt_in and phone_verified` → Twilio `POST /2010-04-01/Accounts/{SID}/Messages.json`. Body under 160 characters, for example:
  `Glow & Save: Laneige Lip Mask is now $18.00 at Ulta (was $24). {short link} Reply STOP to opt out.`
- Insert into `alert_notifications`; update `last_notified_price`, `last_notified_at`.
- On a send failure, log `status='failed'` and leave the alert active.

### 5.6 `twilio-inbound`
Twilio webhook. On `STOP` / `UNSUBSCRIBE` → `sms_opt_in = false`; on `START` → `true`. Validate the `X-Twilio-Signature` header.

---

## 6. Scheduling (`supabase/migrations/0002_cron.sql`)

Store the project URL and cron secret in **Vault** first (`select vault.create_secret('...', 'project_url');` and `select vault.create_secret('...', 'cron_secret');`), then:

```sql
select cron.schedule(
  'fetch-prices-every-6h',
  '0 */6 * * *',
  $$
  select net.http_post(
    url     := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
               || '/functions/v1/fetch-prices',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    body    := '{}'::jsonb
  );
  $$
);
```
Deploy `fetch-prices` and `check-alerts` with `--no-verify-jwt`, since they authenticate with the cron secret instead of a user JWT.

---

## 7. Next.js data access

| Page | Query |
|---|---|
| Home | `v_product_summary` where `highest_list_price > lowest_price` ordered by discount % (deals); recent products (trending); category counts |
| Search | `rpc('search_products', { q })` → if `< 3` results, `POST /api/search` → `search-and-ingest` |
| Product | `products` by slug + `product_variants` + `listings(*, retailers(*))` ordered by `current_price` + `price_history` for the selected variant (last 90 days) + `v_variant_90d_low` |
| Watchlist | `price_alerts(*, product_variants(*, products(*)))` for the current user + best price per variant |
| Settings | `profiles` (own row) |
| `/go/[listingId]` | insert `affiliate_clicks` (service role), `302` to `affiliate_url ?? url` |

Use `@supabase/ssr` for both clients; use server components for catalog reads; never import the service role key into client code.

---

## 8. Environment variables (`.env.local`)
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=        # server only (go/ route, phone verification)
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

---

## 9. Design tokens (match Handover 2)
```ts
// tailwind.config.ts → theme.extend.colors
butter:  { 50: '#FFFDF5', 100: '#FFF8E1', 200: '#FDEFC3', 300: '#F8E3A1' },  // pale yellow
blush:   { 50: '#FFF5F7', 100: '#FCE4EA', 200: '#F8CBD6', 300: '#F2AFC0' },  // pastel pink
cocoa:   { 400: '#A47864', 500: '#8B5E4A', 600: '#6B4434', 800: '#3E2A22' },// brown
white: '#FFFFFF',
```
Body text `cocoa-800`, primary buttons `cocoa-500` with white text, page background `butter-50`, cards white, highlight tiles `blush-100` / `butter-100`. Bento tiles: `rounded-3xl`, `gap-4`/`gap-5`, soft shadow `0 4px 20px rgba(62,42,34,0.06)`.

---

## 10. Build order / acceptance checklist

- [ ] **Phase 1 — Foundation:** create the Supabase project, run `0001_init.sql`, generate types, Next.js scaffold with Tailwind tokens, auth (magic link + Google).
- [ ] **Phase 2 — Data:** `serpapi.ts`, `match.ts`, `search-and-ingest`; seed about 50 popular products by running ingest for a seed list (Laneige Lip Mask, Dyson Airwrap, Olaplex No.3, Rare Beauty Blush, CeraVe Moisturizing Cream, …). ✅ Searching a seeded product returns results from the DB without an API call.
- [ ] **Phase 3 — Product page:** price table sorted cheapest first, variant picker, price history chart, 90-day-low badge. ✅ Changing a listing price in SQL creates exactly one `price_history` row.
- [ ] **Phase 4 — Cron:** `fetch-prices` + `0002_cron.sql`. ✅ `cron.job_run_details` shows successful runs and `last_checked_at` advances.
- [ ] **Phase 5 — Alerts:** alert form, watchlist, `check-alerts` + Resend. ✅ Setting a target above the current price triggers one email; re-running the function does **not** send a duplicate.
- [ ] **Phase 6 — SMS:** phone verification (Twilio Verify), opt-in checkbox with consent wording, `twilio-inbound` STOP handling, A2P 10DLC registration.
- [ ] **Phase 7 — Monetization and legal:** affiliate links + `/go` redirect, disclosure page and footer notice, privacy policy, unsubscribe page.

## 11. Guardrails
- Never expose `SERPAPI_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, Resend or Twilio keys to the browser.
- Rate-limit `search-and-ingest`; cap SerpApi calls per run to stay within the plan's monthly quota.
- Don't scrape retailers directly unless their terms allow it; prefer APIs and affiliate feeds.
- Show "Prices last checked X hours ago". Prices can change between checks.
