import type { NextRequest } from "next/server";
import { cacheLife, cacheTag } from "next/cache";
import sharp from "sharp";
import { createPublicClient } from "@/lib/supabase/public";

// Product photos, made consistent: the cleanest of the product's photos
// (white background preferred), trimmed to the product and centred on a white
// square with even padding. Only serves photos that belong to a product in the
// catalog, so it can't be used as an open image proxy.

// Bump when the processing below changes: it is part of the cache key, so every
// cached photo is rebuilt with the new look.
const PIPELINE_VERSION = 3;

const SIZE = 640; // output square
const INNER = 544; // the product's longest side inside it (15% padding overall)
const MAX_BYTES = 6_000_000;
const MAX_CANDIDATES = 6;
// Share of the border that must be near-white to count as a studio shot. Tight
// crops touch the edge, so half is plenty; lifestyle and coloured backdrops score ~0.
const CLEAN_EDGE = 0.5;

/** Near-white: light and colourless (pure, off-white or very light grey). */
const nearWhite = (r: number, g: number, b: number, floor = 225) =>
  Math.min(r, g, b) >= floor && Math.max(r, g, b) - Math.min(r, g, b) < 16;

async function download(url: string): Promise<Buffer | null> {
  try {
    if (new URL(url).protocol !== "https:") return null;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { accept: "image/*" } });
    if (!res.ok || !(res.headers.get("content-type") ?? "").startsWith("image/")) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length > 0 && buf.length <= MAX_BYTES ? buf : null;
  } catch {
    return null;
  }
}

/** 0–1: how much of the photo's outer border is near-white (1 = clean studio shot). */
async function edgeScore(buf: Buffer): Promise<number> {
  const N = 64;
  const { data, info } = await sharp(buf)
    .flatten({ background: "#ffffff" })
    .resize(N, N, { fit: "fill" })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const ch = info.channels;
  let light = 0;
  let total = 0;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if (x > 3 && x < N - 4 && y > 3 && y < N - 4) continue; // border band only
      const i = (y * N + x) * ch;
      total++;
      if (ch >= 3 ? nearWhite(data[i], data[i + 1], data[i + 2]) : data[i] >= 225) light++;
    }
  }
  return light / total;
}

/**
 * Studio backdrops are often #f4f4f4-ish. Flood-fill from the photo's edges
 * through near-white pixels and set them to pure white, so every card matches.
 * Only backdrop connected to the edge changes: pale products (white bottles,
 * clear glass) keep their own light pixels because their outline stops the fill.
 */
function whitenBackdrop(data: Buffer, w: number, h: number, ch: number) {
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  const push = (p: number) => {
    if (seen[p]) return;
    seen[p] = 1;
    const i = p * ch;
    if (nearWhite(data[i], data[i + 1], data[i + 2], 232)) stack.push(p);
  };
  for (let x = 0; x < w; x++) {
    push(x);
    push((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    push(y * w);
    push(y * w + w - 1);
  }
  while (stack.length) {
    const p = stack.pop()!;
    const i = p * ch;
    data[i] = data[i + 1] = data[i + 2] = 255;
    const x = p % w;
    if (x > 0) push(p - 1);
    if (x < w - 1) push(p + 1);
    if (p >= w) push(p - w);
    if (p < w * (h - 1)) push(p + w);
  }
}

/** Trim the empty border, whiten an off-white backdrop, then centre on a white square. */
async function normalize(buf: Buffer): Promise<Buffer> {
  const flat = await sharp(buf).flatten({ background: "#ffffff" }).toBuffer();
  const trimmed = await sharp(flat)
    .trim({ background: "#ffffff", threshold: 30 })
    .toBuffer()
    .catch(() => flat); // an all-white image can't be trimmed
  const { data, info } = await sharp(trimmed)
    .resize(INNER, INNER, { fit: "inside" })
    .toColourspace("srgb")
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  whitenBackdrop(data, info.width, info.height, info.channels);
  const fitted = await sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } })
    .png()
    .toBuffer();
  return sharp({ create: { width: SIZE, height: SIZE, channels: 3, background: "#ffffff" } })
    .composite([{ input: fitted, gravity: "center" }])
    .webp({ quality: 82 })
    .toBuffer();
}

type Rendered = { kind: "image"; bytes: Uint8Array } | { kind: "fallback" } | { kind: "unknown" };

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- version only keys the cache
async function render(src: string, version: number): Promise<Rendered> {
  "use cache";
  cacheLife("max");
  cacheTag("product-images");

  const { data } = await createPublicClient()
    .from("products")
    .select("image_url, image_candidates")
    .eq("image_url", src)
    .limit(1)
    .maybeSingle();
  if (!data) return { kind: "unknown" };

  // Google's order, current photo first; take the first clean studio shot,
  // otherwise the cleanest one we saw.
  const urls = [...new Set([src, ...(data.image_candidates ?? [])])].slice(0, MAX_CANDIDATES);
  let best: { buf: Buffer; score: number } | null = null;
  for (const url of urls) {
    const buf = await download(url);
    if (!buf) continue;
    const score = await edgeScore(buf).catch(() => -1);
    if (score < 0) continue;
    if (!best || score > best.score) best = { buf, score };
    if (score >= CLEAN_EDGE) break;
  }
  if (!best) return { kind: "fallback" };

  try {
    return { kind: "image", bytes: new Uint8Array(await normalize(best.buf)) };
  } catch {
    return { kind: "fallback" };
  }
}

export async function GET(req: NextRequest) {
  const src = req.nextUrl.searchParams.get("u");
  if (!src || src.length > 2048) return new Response("Bad request", { status: 400 });

  const result = await render(src, PIPELINE_VERSION);
  if (result.kind === "unknown") return new Response("Not found", { status: 404 });
  // Couldn't fetch or process it: send the browser to the original photo.
  if (result.kind === "fallback") return Response.redirect(src, 302);

  return new Response(Buffer.from(result.bytes), {
    headers: {
      "content-type": "image/webp",
      "cache-control": "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=604800",
    },
  });
}
