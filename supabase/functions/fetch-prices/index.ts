// fetch-prices (spec §5.3): scheduled refresh of the stalest tracked products.
// Invoked by pg_cron every 6 hours with the x-cron-secret header.
//
// Cost per product: 1 Immersive Product call (2 more only if Google's page
// token expired and must be re-found). FETCH_BATCH_SIZE caps products per run;
// the monthly budget in serpapi_usage caps everything.

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { BudgetExceeded, reserveSearch } from "../_shared/budget.ts";
import { hasSecret, json } from "../_shared/http.ts";
import { ingestProduct } from "../_shared/ingest.ts";
import { immersiveProduct, type ImmersiveProduct, searchShopping } from "../_shared/serpapi.ts";
import { supabaseAdmin } from "../_shared/supabaseAdmin.ts";

const n = Number(Deno.env.get("FETCH_BATCH_SIZE") ?? "1");
const BATCH_SIZE = Number.isFinite(n) && n >= 0 ? Math.min(Math.floor(n), 50) : 1;

interface DueProduct {
  id: string;
  brand: string;
  name: string;
  serp_product_id: string | null;
  serp_page_token: string;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const db = supabaseAdmin();
  if (!(await hasSecret(db, req, "x-cron-secret", "cron_secret"))) {
    return json({ error: "unauthorized" }, 401);
  }

  const { data: due, error } = await db.rpc("due_products", { p_limit: BATCH_SIZE });
  if (error) return json({ error: `due_products: ${error.message}` }, 500);

  const summary = {
    productsChecked: 0,
    listingsUpdated: 0,
    markedOutOfStock: 0,
    searchesUsed: 0,
    budgetReached: false,
    errors: [] as string[],
  };
  const retailerCache = new Map<string, string>();

  for (const p of (due ?? []) as DueProduct[]) {
    await db.from("products").update({ refresh_attempted_at: new Date().toISOString() }).eq("id", p.id);
    try {
      const { product, token } = await loadProduct(db, p, summary);
      if (!product) {
        summary.errors.push(`${p.brand} ${p.name}: no longer found`);
        continue;
      }
      const res = await ingestProduct(
        db,
        { product, pageToken: token, googleProductId: p.serp_product_id ?? undefined, knownProductId: p.id, trackMisses: true },
        retailerCache,
      );
      summary.productsChecked++;
      summary.listingsUpdated += res.listingsUpserted;
      summary.markedOutOfStock += res.markedOutOfStock;
    } catch (e) {
      if (e instanceof BudgetExceeded) {
        summary.budgetReached = true;
        break;
      }
      summary.errors.push(`${p.brand} ${p.name}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // Spec §2 step 5: tell watchers about drops. Runs even when nothing was
  // refreshed, so alerts on prices changed by other paths still go out.
  const alerts = await runCheckAlerts(req.headers.get("x-cron-secret")!);
  console.log("fetch-prices", JSON.stringify({ ...summary, alerts }));
  return json({ ...summary, alerts });
});

async function runCheckAlerts(cronSecret: string): Promise<unknown> {
  try {
    const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/check-alerts`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-cron-secret": cronSecret },
      body: "{}",
      signal: AbortSignal.timeout(120_000),
    });
    return await res.json().catch(() => ({ status: res.status }));
  } catch (e) {
    return { error: String(e instanceof Error ? e.message : e) };
  }
}

/** Stored token first; if Google expired it, re-find the product with one Shopping search. */
async function loadProduct(
  db: ReturnType<typeof supabaseAdmin>,
  p: DueProduct,
  summary: { searchesUsed: number },
): Promise<{ product: ImmersiveProduct | null; token: string }> {
  await reserveSearch(db);
  summary.searchesUsed++;
  const direct = await immersiveProduct(p.serp_page_token).catch(() => null);
  if (direct && direct.stores.length) return { product: direct, token: p.serp_page_token };

  await reserveSearch(db);
  summary.searchesUsed++;
  const results = await searchShopping(`${p.brand} ${p.name}`);
  // Same Google product id, or a title naming the same brand and product. Never
  // just "the top result": that could write another product's prices here.
  const brand = p.brand.toLowerCase();
  const nameStart = p.name.toLowerCase().split(/\s+/).slice(0, 2).join(" ");
  const match =
    results.find((r) => p.serp_product_id && r.product_id === p.serp_product_id && r.immersive_product_page_token) ??
    results.find((r) => {
      const t = r.title.toLowerCase();
      return r.immersive_product_page_token && t.includes(brand) && t.includes(nameStart);
    });
  if (!match?.immersive_product_page_token) return { product: null, token: p.serp_page_token };

  await reserveSearch(db);
  summary.searchesUsed++;
  const product = await immersiveProduct(match.immersive_product_page_token);
  return { product, token: match.immersive_product_page_token };
}
