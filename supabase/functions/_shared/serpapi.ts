// SerpApi source adapter (spec §5.1). Field names checked against SerpApi's
// Google Shopping and Google Immersive Product docs (Dec 2026).
//
// Cost model: every call below is 1 SerpApi search, including empty results.
// Callers must reserve budget first (see budget.ts).

const BASE = "https://serpapi.com/search.json";

function apiKey() {
  const key = Deno.env.get("SERPAPI_KEY");
  if (!key) throw new Error("SERPAPI_KEY is not set");
  return key;
}

/** One row of `shopping_results`: a product with one seller's price. */
export interface ShoppingResult {
  title: string;
  product_id?: string;
  immersive_product_page_token?: string;
  source?: string;
  extracted_price?: number;
  thumbnail?: string;
  multiple_sources?: boolean;
}

/** One row of `product_results.stores` from the Immersive Product API. */
export interface ImmersiveStore {
  name: string;
  link?: string;
  extracted_price?: number;
  extracted_original_price?: number;
  shipping?: string;
  shipping_extracted?: number;
  tags?: string[];
}

export interface ImmersiveProduct {
  title: string;
  brand?: string;
  thumbnails?: string[];
  stores: ImmersiveStore[];
}

/** Normalized offer, shared by every price source (SerpApi now, affiliate feeds later). */
export interface NormalizedOffer {
  source: "serpapi" | "rakuten" | "impact" | "cj";
  retailerName: string;
  retailerDomain: string;
  url: string;
  price: number;
  listPrice?: number;
  shipping?: number;
  inStock: boolean;
}

async function call(params: Record<string, string>) {
  const qs = new URLSearchParams({ ...params, api_key: apiKey() });
  const res = await fetch(`${BASE}?${qs}`, { signal: AbortSignal.timeout(30_000) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok && !json.error) throw new Error(`SerpApi HTTP ${res.status}`);
  return json as Record<string, unknown> & { error?: string };
}

const isEmptyError = (msg?: string) => !!msg && /hasn't returned any results|no results/i.test(msg);

/** engine=google_shopping: ~40 products, one seller price each. */
export async function searchShopping(query: string): Promise<ShoppingResult[]> {
  const json = await call({ engine: "google_shopping", q: query, gl: "us", hl: "en" });
  if (json.error) {
    if (isEmptyError(json.error)) return [];
    throw new Error(`SerpApi: ${json.error}`);
  }
  const rows = (json.shopping_results as ShoppingResult[] | undefined) ?? [];
  return rows.filter((r) => r && typeof r.title === "string");
}

/** engine=google_immersive_product with more_stores: up to ~13 stores with merchant links. */
export async function immersiveProduct(pageToken: string): Promise<ImmersiveProduct | null> {
  const json = await call({ engine: "google_immersive_product", page_token: pageToken, more_stores: "true" });
  if (json.error) {
    if (isEmptyError(json.error)) return null;
    throw new Error(`SerpApi: ${json.error}`);
  }
  const p = json.product_results as ImmersiveProduct | undefined;
  if (!p || typeof p.title !== "string") return null;
  return { ...p, stores: Array.isArray(p.stores) ? p.stores : [] };
}

// Resale and secondhand marketplaces: their listings are used, bundled or
// counterfeit-prone, so their prices would mislead a new-price comparison.
const RESALE_SITE =
  /\b(ebay|poshmark|mercari|depop|thredup|vinted|grailed|offerup|tradesy|therealreal|whatnot|swappa|kidizen|curtsy)\b/i;
const RESALE_TITLE =
  /'s closet\b|\bpm-\d|\blots?\b(?! of)|\bpre-?owned\b|\bused\b|\brefurbished\b|\brenewed\b|\brestored\b|\breconditioned\b|\bopen box\b|\bdamaged\b|\bnwob\b|\bnwt\b/i;
const RESALE_TAG = /\b(used|pre-?owned|refurbished|renewed|restored|reconditioned|open box)\b/i;
const RESALE_URL = /(refurbish|renewed|restored|recondition|pre-?owned|open-?box)/i;

// With this many offers, one far below the median is almost never a real new
// unit (restored, missing parts, counterfeit, or a different item).
const MIN_OFFERS_FOR_OUTLIER_CHECK = 4;
const OUTLIER_FRACTION = 0.45;

function dropPriceOutliers(offers: NormalizedOffer[]): NormalizedOffer[] {
  if (offers.length < MIN_OFFERS_FOR_OUTLIER_CHECK) return offers;
  const prices = offers.map((o) => o.price).sort((a, b) => a - b);
  const mid = Math.floor(prices.length / 2);
  const median = prices.length % 2 ? prices[mid] : (prices[mid - 1] + prices[mid]) / 2;
  return offers.filter((o) => o.price >= median * OUTLIER_FRACTION);
}

/** True for a Shopping result that is a secondhand, refurbished or bulk-lot listing. */
export function isResaleListing(title: string, source?: string): boolean {
  return RESALE_TITLE.test(title) || (!!source && RESALE_SITE.test(source));
}

/** Stores → offers: keep only http(s) merchant links with a price; one offer per domain (cheapest). */
export function storesToOffers(stores: ImmersiveStore[]): NormalizedOffer[] {
  const byDomain = new Map<string, NormalizedOffer>();
  for (const s of stores) {
    if (!s?.name || !s.link || typeof s.extracted_price !== "number" || s.extracted_price <= 0) continue;
    let url: URL;
    try {
      url = new URL(s.link);
    } catch {
      continue;
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") continue;
    if (/(^|\.)google\./.test(url.hostname)) continue; // not a merchant page

    const domain = url.hostname.replace(/^www\./, "").toLowerCase();
    if (RESALE_SITE.test(domain) || RESALE_SITE.test(s.name)) continue;
    if ((s.tags ?? []).some((t) => RESALE_TAG.test(t))) continue;
    if (RESALE_URL.test(url.pathname)) continue;
    const shipping =
      typeof s.shipping_extracted === "number"
        ? s.shipping_extracted
        : /free/i.test(s.shipping ?? "")
          ? 0
          : undefined;
    const listPrice =
      typeof s.extracted_original_price === "number" && s.extracted_original_price > s.extracted_price
        ? s.extracted_original_price
        : undefined;

    const offer: NormalizedOffer = {
      source: "serpapi",
      retailerName: s.name.trim().slice(0, 80),
      retailerDomain: domain,
      url: url.toString(),
      price: Math.round(s.extracted_price * 100) / 100,
      listPrice,
      shipping,
      inStock: true, // Google only lists offers it considers available
    };
    const prev = byDomain.get(domain);
    if (!prev || offer.price < prev.price) byDomain.set(domain, offer);
  }
  return dropPriceOutliers([...byDomain.values()]);
}
