// search-and-ingest (spec §5.4): live SerpApi lookup for a query the catalog
// can't answer yet. Called only by the website's /api/search route.
//
// Cost per fresh query: 1 Google Shopping search + 1 Immersive Product call per
// product ingested (INGEST_MAX_PRODUCTS, default 3) → at most 4 searches.
// Guards: shared secret, query cache, per-IP + daily rate limits, monthly budget.

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { BudgetExceeded, reserveSearch } from "../_shared/budget.ts";
import { hasSecret, json } from "../_shared/http.ts";
import { ingestProduct } from "../_shared/ingest.ts";
import { normalizedKey, normalizeQuery } from "../_shared/match.ts";
import { immersiveProduct, isResaleListing, searchShopping, type ShoppingResult } from "../_shared/serpapi.ts";
import { supabaseAdmin } from "../_shared/supabaseAdmin.ts";

const envInt = (name: string, fallback: number) => {
  const n = Number(Deno.env.get(name));
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
};

const MAX_PRODUCTS = envInt("INGEST_MAX_PRODUCTS", 3);
const PER_IP_PER_MINUTE = envInt("INGEST_PER_IP_PER_MINUTE", 5);
const DAILY_LIMIT = envInt("INGEST_DAILY_LIMIT", 20);
const CACHE_DAYS = envInt("QUERY_CACHE_DAYS", 7);

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const db = supabaseAdmin();
  if (!(await hasSecret(db, req, "x-ingest-secret", "ingest_secret"))) {
    return json({ error: "unauthorized" }, 401);
  }

  const body = await req.json().catch(() => ({}));
  const raw = typeof body.q === "string" ? body.q : "";
  const ipHash = typeof body.ipHash === "string" ? body.ipHash.slice(0, 64) : "unknown";
  const q = normalizeQuery(raw).slice(0, 100);
  if (q.length < 2) return json({ error: "query too short" }, 400);

  // 1. Already looked this up recently? Never pay twice.
  const { data: cached } = await db
    .from("search_queries")
    .select("product_ids, ingested_at")
    .eq("query_norm", q)
    .maybeSingle();
  if (cached && Date.now() - new Date(cached.ingested_at).getTime() < CACHE_DAYS * 86_400_000) {
    return json({ status: "cached", productIds: cached.product_ids, searchesUsed: 0 });
  }

  // 2. Rate limits (per visitor and overall).
  const minuteAgo = new Date(Date.now() - 60_000).toISOString();
  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
  const [perIp, perDay] = await Promise.all([
    db.from("ingest_requests").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", minuteAgo),
    db.from("ingest_requests").select("id", { count: "exact", head: true }).gte("created_at", dayAgo),
  ]);
  if ((perIp.count ?? 0) >= PER_IP_PER_MINUTE) return json({ status: "rate_limited", scope: "visitor" }, 429);
  if ((perDay.count ?? 0) >= DAILY_LIMIT) return json({ status: "rate_limited", scope: "daily" }, 429);
  await db.from("ingest_requests").insert({ ip_hash: ipHash, query_norm: q });

  // 3. Live lookup.
  let searchesUsed = 0;
  const productIds: string[] = [];
  const errors: string[] = [];
  try {
    await reserveSearch(db);
    searchesUsed++;
    const results = await searchShopping(q);

    const retailerCache = new Map<string, string>();
    for (const r of pickCandidates(results, MAX_PRODUCTS)) {
      try {
        await reserveSearch(db);
        searchesUsed++;
        const product = await immersiveProduct(r.immersive_product_page_token!);
        if (!product || product.stores.length === 0) continue;
        const res = await ingestProduct(
          db,
          { product, pageToken: r.immersive_product_page_token!, googleProductId: r.product_id, thumbnail: r.thumbnail },
          retailerCache,
        );
        if (!productIds.includes(res.productId)) productIds.push(res.productId);
      } catch (e) {
        if (e instanceof BudgetExceeded) throw e;
        errors.push(String(e instanceof Error ? e.message : e));
      }
    }
  } catch (e) {
    if (e instanceof BudgetExceeded) {
      return json({ status: "budget", productIds, searchesUsed }, productIds.length ? 200 : 503);
    }
    console.error("search-and-ingest failed:", e);
    return json({ status: "error", error: "lookup failed", productIds, searchesUsed }, 502);
  }

  // 4. Remember the answer (even an empty one) so repeats hit only the DB.
  await db.from("search_queries").upsert({ query_norm: q, product_ids: productIds, ingested_at: new Date().toISOString() });

  if (errors.length) console.error("ingest item errors:", errors);
  return json({ status: "ok", productIds, searchesUsed, itemErrors: errors.length });
});

/** Distinct products that have an immersive token, in Google's ranking order. */
function pickCandidates(results: ShoppingResult[], max: number) {
  const seen = new Set<string>();
  const picked: ShoppingResult[] = [];
  for (const r of results) {
    if (!r.immersive_product_page_token) continue;
    if (isResaleListing(r.title, r.source)) continue;
    const key = r.product_id ?? normalizedKey("", r.title);
    if (seen.has(key)) continue;
    seen.add(key);
    picked.push(r);
    if (picked.length >= max) break;
  }
  return picked;
}
