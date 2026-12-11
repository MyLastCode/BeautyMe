// search-and-ingest (spec §5.4): live SerpApi lookup for a query the catalog
// can't answer yet. Called only by the website's /api/search route.
//
// Cost per fresh query: 1 Google Shopping search + 1 Immersive Product call per
// product ingested (INGEST_MAX_PRODUCTS, default 3) → at most 4 searches.
// Guards: shared secret, query cache, per-IP + daily rate limits, monthly budget.
//
// With { productId } instead of { q }, it prices one catalog product that was
// added without prices (2 searches), under the same guards.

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
  const ipHash = typeof body.ipHash === "string" ? body.ipHash.slice(0, 64) : "unknown";

  if (typeof body.productId === "string") {
    if (!UUID_RE.test(body.productId)) return json({ error: "invalid product" }, 400);
    return await priceCatalogProduct(db, body.productId, ipHash);
  }

  const raw = typeof body.q === "string" ? body.q : "";
  const q = normalizeQuery(raw).slice(0, 100);
  if (q.length < 2) return json({ error: "query too short" }, 400);

  // 1. Already looked this up recently? Never pay twice.
  const cached = await recentLookup(db, q);
  if (cached) return json({ status: "cached", productIds: cached, searchesUsed: 0 });

  // 2. Rate limits (per visitor and overall).
  const limited = await rateLimited(db, ipHash);
  if (limited) return limited;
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

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Db = ReturnType<typeof supabaseAdmin>;

/** Product ids remembered for this lookup key, if it ran within CACHE_DAYS. */
async function recentLookup(db: Db, key: string): Promise<string[] | null> {
  const { data } = await db.from("search_queries").select("product_ids, ingested_at").eq("query_norm", key).maybeSingle();
  if (data && Date.now() - new Date(data.ingested_at).getTime() < CACHE_DAYS * 86_400_000) return data.product_ids;
  return null;
}

/** A 429 response when this visitor or the whole site is over its lookup limit. */
async function rateLimited(db: Db, ipHash: string): Promise<Response | null> {
  const minuteAgo = new Date(Date.now() - 60_000).toISOString();
  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
  const [perIp, perDay] = await Promise.all([
    db.from("ingest_requests").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", minuteAgo),
    db.from("ingest_requests").select("id", { count: "exact", head: true }).gte("created_at", dayAgo),
  ]);
  if ((perIp.count ?? 0) >= PER_IP_PER_MINUTE) return json({ status: "rate_limited", scope: "visitor" }, 429);
  if ((perDay.count ?? 0) >= DAILY_LIMIT) return json({ status: "rate_limited", scope: "daily" }, 429);
  return null;
}

/**
 * First price lookup for a catalog product (one added without prices).
 * Cost: 1 Shopping search + 1 Immersive Product call. The result, found or
 * not, is remembered for CACHE_DAYS so repeat clicks never pay again.
 */
async function priceCatalogProduct(db: Db, productId: string, ipHash: string) {
  const { data: p, error } = await db
    .from("products")
    .select("id, brand, name, serp_page_token")
    .eq("id", productId)
    .maybeSingle();
  if (error) return json({ status: "error", error: "lookup failed" }, 500);
  if (!p) return json({ error: "not found" }, 404);
  if (p.serp_page_token) return json({ status: "cached", productIds: [p.id], searchesUsed: 0 });

  const key = `product:${p.id}`;
  const cached = await recentLookup(db, key);
  if (cached) return json({ status: "cached", productIds: cached, searchesUsed: 0 });

  const limited = await rateLimited(db, ipHash);
  if (limited) return limited;
  await db.from("ingest_requests").insert({ ip_hash: ipHash, query_norm: key });
  await db.from("products").update({ refresh_attempted_at: new Date().toISOString() }).eq("id", p.id);

  let searchesUsed = 0;
  const remember = (ids: string[]) =>
    db.from("search_queries").upsert({ query_norm: key, product_ids: ids, ingested_at: new Date().toISOString() });
  try {
    await reserveSearch(db);
    searchesUsed++;
    const match = bestTitleMatch(await searchShopping(`${p.brand} ${p.name}`), p.brand, p.name);
    if (!match) {
      await remember([]);
      return json({ status: "ok", productIds: [], searchesUsed });
    }

    await reserveSearch(db);
    searchesUsed++;
    const product = await immersiveProduct(match.immersive_product_page_token!);
    if (!product || product.stores.length === 0) {
      await remember([]);
      return json({ status: "ok", productIds: [], searchesUsed });
    }
    await ingestProduct(
      db,
      {
        product,
        pageToken: match.immersive_product_page_token!,
        googleProductId: match.product_id,
        thumbnail: match.thumbnail,
        knownProductId: p.id,
      },
      new Map(),
    );
    await remember([p.id]);
    return json({ status: "ok", productIds: [p.id], searchesUsed });
  } catch (e) {
    if (e instanceof BudgetExceeded) return json({ status: "budget", productIds: [], searchesUsed }, 503);
    console.error("price product failed:", e);
    return json({ status: "error", error: "lookup failed", productIds: [], searchesUsed }, 502);
  }
}

// 2 of 3 words is too loose ("Lip Sleeping Mask" vs "Water Sleeping Mask"); 3 of 4 is fine.
const MIN_TITLE_MATCH = 0.75;

const STOP_WORDS = new Set(["the", "and", "of", "with", "for", "in", "a", "an", "by"]);

function words(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9%]+/g, " ")
    .split(" ")
    .filter((w) => w && !STOP_WORDS.has(w));
}

const squash = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");

/**
 * The Shopping result that is this product: the brand must appear in the
 * title and at least 75% of the name's words must too. Never just "the top
 * result", which could attach another product's prices to this one.
 */
function bestTitleMatch(results: ShoppingResult[], brand: string, name: string): ShoppingResult | null {
  const want = words(name);
  if (want.length === 0) return null;
  const brandKey = squash(brand);
  let best: ShoppingResult | null = null;
  let bestScore = MIN_TITLE_MATCH - 1e-9;
  for (const r of results.slice(0, 20)) {
    if (!r.immersive_product_page_token || isResaleListing(r.title, r.source)) continue;
    if (!squash(r.title).includes(brandKey)) continue;
    const have = new Set(words(r.title));
    const score = want.filter((w) => have.has(w)).length / want.length;
    if (score > bestScore) {
      best = r;
      bestScore = score;
    }
  }
  return best;
}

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
