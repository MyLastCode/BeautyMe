// Write one SerpApi product (with all its stores) into the catalog:
// match or create the product → match or create the variant → upsert
// retailers → upsert listings. The listings trigger logs price_history.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { guessBrand, guessCategory, normalizedKey, parseSize, productName, slugify } from "./match.ts";
import { type ImmersiveProduct, type NormalizedOffer, storesToOffers } from "./serpapi.ts";

export interface IngestInput {
  product: ImmersiveProduct;
  pageToken: string;
  googleProductId?: string;
  thumbnail?: string;
  /** Refreshing a known product: skip matching and write to this one. */
  knownProductId?: string;
  /** Count stores that disappeared (refresh runs only). */
  trackMisses?: boolean;
}

export interface IngestResult {
  productId: string;
  variantId: string;
  created: boolean;
  listingsUpserted: number;
  markedOutOfStock: number;
}

const MISSES_BEFORE_OUT_OF_STOCK = 3;

/** Query result that must have data. */
function must<T>(res: { data: T; error: { message: string } | null }, ctx: string): NonNullable<T> {
  if (res.error) throw new Error(`${ctx}: ${res.error.message}`);
  if (res.data == null) throw new Error(`${ctx}: no data`);
  return res.data as NonNullable<T>;
}

/** Write that must succeed (returns no data). */
function ok(res: { error: { message: string } | null }, ctx: string) {
  if (res.error) throw new Error(`${ctx}: ${res.error.message}`);
}

export async function ingestProduct(db: SupabaseClient, input: IngestInput, retailerCache: Map<string, string>): Promise<IngestResult> {
  const { product } = input;
  const brand = (product.brand?.trim() || guessBrand(product.title)).slice(0, 60);
  const name = productName(product.title, brand);
  const size = parseSize(product.title);
  const image = product.thumbnails?.[0] ?? input.thumbnail ?? null;
  // Every photo Google lists, so the site can pick the cleanest (see app/api/img).
  const candidates = [...new Set([...(product.thumbnails ?? []), input.thumbnail].filter((u): u is string => !!u))].slice(0, 8);

  // 1. Product
  let productId = input.knownProductId ?? (await matchProduct(db, brand, name, input.googleProductId));
  let created = false;
  if (!productId) {
    productId = await createProduct(db, {
      brand,
      name,
      category: guessCategory(`${product.title} ${brand}`),
      image_url: image,
      image_candidates: candidates,
      serp_product_id: input.googleProductId ?? null,
      serp_page_token: input.pageToken,
    });
    created = true;
  } else {
    const current = must(
      await db.from("products").select("image_url, serp_product_id").eq("id", productId).single(),
      "load product",
    );
    ok(
      await db
        .from("products")
        .update({
          serp_page_token: input.pageToken,
          serp_product_id: current.serp_product_id ?? input.googleProductId ?? null,
          image_url: current.image_url ?? image,
          ...(candidates.length ? { image_candidates: candidates } : {}),
        })
        .eq("id", productId), "update product");
  }

  // 2. Variant
  const variantId = await matchVariant(db, productId, size);

  // 3. Retailers + listings
  const offers = storesToOffers(product.stores);
  const now = new Date().toISOString();
  const rowsByRetailer = new Map<string, Record<string, unknown>>();
  for (const offer of offers) {
    const retailerId = await findOrCreateRetailer(db, offer, retailerCache);
    const prev = rowsByRetailer.get(retailerId);
    if (prev && (prev.current_price as number) <= offer.price) continue;
    rowsByRetailer.set(retailerId, {
      variant_id: variantId,
      retailer_id: retailerId,
      url: offer.url,
      current_price: offer.price,
      list_price: offer.listPrice ?? null,
      shipping_cost: offer.shipping ?? null,
      in_stock: offer.inStock,
      source: offer.source,
      last_checked_at: now,
      miss_count: 0,
    });
  }
  const rows = [...rowsByRetailer.values()];
  if (rows.length) {
    ok(await db.from("listings").upsert(rows, { onConflict: "retailer_id,variant_id" }), "upsert listings");
  }

  // 4. Stores that vanished from this refresh
  let markedOutOfStock = 0;
  if (input.trackMisses) {
    const seen = new Set(rowsByRetailer.keys());
    const existing = must(
      await db
        .from("listings")
        .select("id, retailer_id, miss_count, in_stock")
        .eq("variant_id", variantId)
        .eq("source", "serpapi"),
      "load listings",
    );
    for (const l of existing) {
      if (seen.has(l.retailer_id)) continue;
      const misses = l.miss_count + 1;
      const goneOut = misses >= MISSES_BEFORE_OUT_OF_STOCK && l.in_stock;
      ok(
        await db
          .from("listings")
          .update({ miss_count: misses, ...(goneOut ? { in_stock: false } : {}) })
          .eq("id", l.id), "mark miss");
      if (goneOut) markedOutOfStock++;
    }
  }

  return { productId, variantId, created, listingsUpserted: rows.length, markedOutOfStock };
}

/** Spec §5.2: Google id → normalized brand+name key → trigram ≥ 0.6 within brand. */
async function matchProduct(db: SupabaseClient, brand: string, name: string, googleProductId?: string) {
  if (googleProductId) {
    const byId = must(
      await db.from("products").select("id").eq("serp_product_id", googleProductId).limit(1),
      "match by google id",
    );
    if (byId[0]) return byId[0].id as string;
  }

  const key = normalizedKey(brand, name);
  const sameBrand = must(
    await db.from("products").select("id, brand, name").ilike("brand", escapeLike(brand)).limit(500),
    "match by key",
  );
  const exact = sameBrand.find((p) => normalizedKey(p.brand, p.name) === key);
  if (exact) return exact.id as string;

  // null = no similar product (a normal outcome), so not must().
  const { data: similar, error } = await db.rpc("find_similar_product", { p_brand: brand, p_name: name, p_min: 0.6 });
  if (error) throw new Error(`match by similarity: ${error.message}`);
  return (similar as string | null) ?? null;
}

async function createProduct(db: SupabaseClient, fields: Record<string, unknown> & { brand: string; name: string }) {
  const base = slugify(`${fields.brand} ${fields.name}`) || "product";
  for (let attempt = 0; attempt < 6; attempt++) {
    const slug = attempt === 0 ? base : `${base}-${attempt + 1}`;
    const { data, error } = await db.from("products").insert({ ...fields, slug }).select("id").single();
    if (!error) return data.id as string;
    if (error.code !== "23505") throw new Error(`create product: ${error.message}`);
  }
  const { data, error } = await db
    .from("products")
    .insert({ ...fields, slug: `${base}-${crypto.randomUUID().slice(0, 8)}` })
    .select("id")
    .single();
  if (error) throw new Error(`create product: ${error.message}`);
  return data.id as string;
}

async function matchVariant(db: SupabaseClient, productId: string, size: { label: string; ml: number } | null) {
  const variants = must(
    await db.from("product_variants").select("id, shade, size_label, is_default").eq("product_id", productId),
    "load variants",
  );
  const label = size?.label.toLowerCase() ?? null;

  const same = variants.find((v) => (v.size_label?.toLowerCase() ?? null) === label && !v.shade);
  if (same) return same.id as string;
  if (!size) {
    const def = variants.find((v) => v.is_default) ?? variants[0];
    if (def) return def.id as string;
  }
  // A size-less, shade-less variant can take on the size we just learned.
  const blank = variants.find((v) => !v.size_label && !v.shade);
  if (blank && size) {
    ok(
      await db.from("product_variants").update({ size_label: size.label, size_ml: size.ml }).eq("id", blank.id), "size variant");
    return blank.id as string;
  }
  const inserted = must(
    await db
      .from("product_variants")
      .insert({
        product_id: productId,
        size_label: size?.label ?? null,
        size_ml: size?.ml ?? null,
        is_default: variants.length === 0,
      })
      .select("id")
      .single(),
    "create variant",
  );
  return inserted.id as string;
}

async function findOrCreateRetailer(db: SupabaseClient, offer: NormalizedOffer, cache: Map<string, string>) {
  const cached = cache.get(offer.retailerDomain);
  if (cached) return cached;

  const byDomain = must(
    await db.from("retailers").select("id").eq("domain", offer.retailerDomain).limit(1),
    "retailer by domain",
  );
  let id = byDomain[0]?.id as string | undefined;

  if (!id) {
    const byName = must(
      await db.from("retailers").select("id").ilike("name", escapeLike(offer.retailerName)).limit(1),
      "retailer by name",
    );
    id = byName[0]?.id as string | undefined;
  }
  if (!id) {
    const { data, error } = await db
      .from("retailers")
      .insert({ name: offer.retailerName, domain: offer.retailerDomain })
      .select("id")
      .single();
    if (error?.code === "23505") {
      // Lost a race, or the name exists under another domain: use that row.
      const d = must(
        await db.from("retailers").select("id").eq("domain", offer.retailerDomain).limit(1),
        "retailer retry domain",
      );
      const n = must(
        await db.from("retailers").select("id").ilike("name", escapeLike(offer.retailerName)).limit(1),
        "retailer retry name",
      );
      id = (d[0]?.id ?? n[0]?.id) as string | undefined;
    } else if (error) {
      throw new Error(`create retailer: ${error.message}`);
    } else {
      id = data.id as string;
    }
  }
  if (!id) throw new Error(`could not resolve retailer ${offer.retailerName}`);
  cache.set(offer.retailerDomain, id);
  return id;
}

function escapeLike(s: string) {
  return s.replace(/[%_\\]/g, (c) => `\\${c}`);
}
