import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { CATEGORIES, type Category, type ProductSummary, toSummary } from "@/lib/types";
import { discountPercent } from "@/lib/format";

// Catalog reads are public and identical for every visitor, so they are cached.
// Prices change at most every 6 hours (cron), so "minutes" freshness is plenty.
// Tag "catalog" lets the price-fetch job revalidate on demand later.

function fail(context: string, error: { message: string } | null): never {
  throw new Error(`${context}: ${error?.message ?? "unknown error"}`);
}

function discountOf(p: ProductSummary) {
  return p.lowest_price == null ? 0 : (discountPercent(p.lowest_price, p.best_list_price) ?? 0);
}

// ───────────── Home ─────────────

/** Products with the biggest gap between list price and lowest price. */
export async function getDeals(limit = 4): Promise<ProductSummary[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog");

  const { data, error } = await createPublicClient()
    .from("v_product_summary")
    .select("*")
    .not("best_list_price", "is", null)
    .not("lowest_price", "is", null)
    .limit(500);
  if (error) fail("getDeals", error);

  return data
    .map(toSummary)
    .filter((p) => discountOf(p) > 0)
    .sort((a, b) => discountOf(b) - discountOf(a))
    .slice(0, limit);
}

export interface RetailerSummary {
  id: string;
  name: string;
  domain: string | null;
  logo_url: string | null;
}

export async function getRetailers(): Promise<RetailerSummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");

  const { data, error } = await createPublicClient()
    .from("retailers")
    .select("id, name, domain, logo_url")
    .order("name");
  if (error) fail("getRetailers", error);
  return data;
}

export async function getCategoryCounts(): Promise<{ category: Category; label: string; count: number }[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");

  const supabase = createPublicClient();
  return Promise.all(
    CATEGORIES.map(async (c) => {
      const { count, error } = await supabase
        .from("products")
        .select("id", { count: "exact", head: true })
        .eq("category", c.value);
      if (error) fail("getCategoryCounts", error);
      return { category: c.value, label: c.label, count: count ?? 0 };
    }),
  );
}

// ───────────── Search ─────────────

export type SortKey = "relevance" | "price" | "discount";

export interface SearchFilters {
  q: string;
  categories: Category[];
  brands: string[];
  min: number | null;
  max: number | null;
  inStock: boolean;
  onSale: boolean;
  sort: SortKey;
}

export async function getBrands(): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");

  const { data, error } = await createPublicClient().from("products").select("brand").order("brand");
  if (error) fail("getBrands", error);
  return [...new Set(data.map((r) => r.brand))];
}

export async function searchCatalog(f: SearchFilters): Promise<ProductSummary[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog");

  const supabase = createPublicClient();
  // The RPC returns rows of v_product_summary, so the same filters apply to both.
  let query = f.q
    ? supabase.rpc("search_products", { q: f.q, max_results: 200 }).select("*")
    : supabase
        .from("v_product_summary")
        .select("*")
        .order("is_priced", { ascending: false })
        .order("name")
        .limit(200);

  if (f.categories.length) query = query.in("category", f.categories);
  if (f.brands.length) query = query.in("brand", f.brands);
  if (f.min != null) query = query.gte("lowest_price", f.min);
  if (f.max != null) query = query.lte("lowest_price", f.max);
  if (f.inStock) query = query.not("lowest_price", "is", null);

  const { data, error } = await query;
  if (error) fail("searchCatalog", error);

  let results = data.map(toSummary);
  // Column-to-column comparison isn't expressible as a PostgREST filter.
  if (f.onSale) results = results.filter((p) => discountOf(p) > 0);

  if (f.sort === "price") {
    results.sort((a, b) => (a.lowest_price ?? Infinity) - (b.lowest_price ?? Infinity));
  } else if (f.sort === "discount" || (f.sort === "relevance" && !f.q)) {
    // Priced products before ones whose prices haven't been looked up yet.
    results.sort((a, b) => discountOf(b) - discountOf(a) || Number(b.is_priced) - Number(a.is_priced));
  }
  return results;
}

// ───────────── Product detail ─────────────

export interface Variant {
  id: string;
  shade: string | null;
  size_label: string | null;
  is_default: boolean;
}

export interface Listing {
  id: string;
  variant_id: string;
  current_price: number | null;
  list_price: number | null;
  shipping_cost: number | null;
  in_stock: boolean;
  last_checked_at: string | null;
  retailer: {
    id: string;
    name: string;
    domain: string | null;
    logo_url: string | null;
    free_shipping_threshold: number | null;
  };
}

export interface HistoryPoint {
  listing_id: string;
  price: number;
  in_stock: boolean;
  recorded_at: string;
}

export interface ProductDetail {
  product: {
    id: string;
    slug: string;
    brand: string;
    name: string;
    category: string;
    description: string | null;
    image_url: string | null;
  };
  /** False until a price lookup has found this product at any store. */
  isPriced: boolean;
  /** Last lookup that found no store, for a product that is still unpriced. */
  lookupFailedAt: string | null;
  variants: Variant[];
  listings: Listing[];
  history: HistoryPoint[];
  low90ByVariant: Record<string, number>;
  similar: ProductSummary[];
}

export async function getProductDetail(slug: string): Promise<ProductDetail | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog", `product:${slug}`);

  const supabase = createPublicClient();

  const { data: row, error: pErr } = await supabase
    .from("products")
    .select("id, slug, brand, name, category, description, image_url, serp_page_token, refresh_attempted_at")
    .eq("slug", slug)
    .maybeSingle();
  if (pErr) fail("getProductDetail.product", pErr);
  if (!row) return null;
  // Keep Google's page token on the server: pages only need to know whether it exists.
  const { serp_page_token, refresh_attempted_at, ...product } = row;
  const isPriced = serp_page_token != null;
  const lookupFailedAt = isPriced ? null : refresh_attempted_at;

  const { data: variants, error: vErr } = await supabase
    .from("product_variants")
    .select("id, shade, size_label, is_default")
    .eq("product_id", product.id)
    .order("is_default", { ascending: false })
    .order("size_ml", { ascending: true, nullsFirst: false })
    .order("shade");
  if (vErr) fail("getProductDetail.variants", vErr);

  const variantIds = variants.map((v) => v.id);

  const [listingsRes, lowRes, similarRes] = await Promise.all([
    supabase
      .from("listings")
      .select(
        "id, variant_id, current_price, list_price, shipping_cost, in_stock, last_checked_at, retailer:retailers(id, name, domain, logo_url, free_shipping_threshold)",
      )
      .in("variant_id", variantIds),
    supabase.from("v_variant_90d_low").select("variant_id, low_90d").in("variant_id", variantIds),
    supabase
      .from("v_product_summary")
      .select("*")
      .eq("category", product.category)
      .neq("id", product.id)
      .not("lowest_price", "is", null)
      .limit(3),
  ]);
  if (listingsRes.error) fail("getProductDetail.listings", listingsRes.error);
  if (lowRes.error) fail("getProductDetail.low90", lowRes.error);
  if (similarRes.error) fail("getProductDetail.similar", similarRes.error);

  const listings = listingsRes.data as Listing[];

  const { data: history, error: hErr } = await supabase
    .from("price_history")
    .select("listing_id, price, in_stock, recorded_at")
    .in(
      "listing_id",
      listings.map((l) => l.id),
    )
    .order("recorded_at")
    .limit(10000);
  if (hErr) fail("getProductDetail.history", hErr);

  let similar = similarRes.data.map(toSummary);
  if (similar.length < 3) {
    const { data: more, error } = await supabase
      .from("v_product_summary")
      .select("*")
      .neq("id", product.id)
      .neq("category", product.category)
      .not("lowest_price", "is", null)
      .limit(3 - similar.length);
    if (error) fail("getProductDetail.similarFill", error);
    similar = similar.concat(more.map(toSummary));
  }

  const low90ByVariant: Record<string, number> = {};
  for (const row of lowRes.data) {
    if (row.variant_id && row.low_90d != null) low90ByVariant[row.variant_id] = row.low_90d;
  }

  return { product, isPriced, lookupFailedAt, variants, listings, history, low90ByVariant, similar };
}

/** Sum of the price drops we alerted shoppers to in the last 7 days. */
export async function getWeeklySavings(): Promise<number> {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");

  const { data, error } = await createPublicClient().rpc("weekly_savings");
  if (error) fail("getWeeklySavings", error);
  return Number(data ?? 0);
}
