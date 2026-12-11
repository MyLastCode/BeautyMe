-- api_grants.sql
-- This project does not auto-grant table privileges to the API roles, so grant
-- exactly what the RLS policies are meant to allow. RLS still filters rows.

-- Start clean: drop the stray defaults (TRUNCATE bypasses RLS).
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;

-- Catalog + read views: anyone can read.
grant select on
  public.retailers, public.products, public.product_variants,
  public.listings, public.price_history,
  public.v_product_summary, public.v_variant_best_price, public.v_variant_90d_low
to anon, authenticated;

grant execute on function public.search_products(text, int) to anon, authenticated;

-- Signed-in users: own profile (column-level UPDATE was granted in init), own alerts,
-- own notification log.
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.price_alerts to authenticated;
grant select on public.alert_notifications to authenticated;

-- Server side (Edge Functions, /go route): full access; bypasses RLS by design.
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on function public.search_products(text, int) to service_role;
alter default privileges in schema public
  grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public
  grant usage, select on sequences to service_role;
