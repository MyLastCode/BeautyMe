import type { NextRequest } from "next/server";
import { cacheLife, cacheTag } from "next/cache";
import sharp from "sharp";
import { createPublicClient } from "@/lib/supabase/public";

// Product photos, made consistent: a studio shot from the product's photos
// when there is one (white backdrop, no marketing text), trimmed to the product and centred on a white
// square with even padding. Only serves photos that belong to a product in the
// catalog, so it can't be used as an open image proxy.

// Bump when the processing below changes: it is part of the cache key, so every
// cached photo is rebuilt with the new look.
const PIPELINE_VERSION = 4;

const SIZE = 640; // output square
const INNER = 544; // the product's longest side inside it (15% padding overall)
const MAX_BYTES = 6_000_000;
const MAX_CANDIDATES = 6; // later photos are mostly ads and before/after shots
// A studio shot: at least half the border near-white (tight crops touch the
// edge; lifestyle and coloured backdrops score ~0) and little fine detail
// (marketing graphics full of text score above ~0.07). Tuned on real catalog photos.
const MIN_WHITE_BORDER = 0.5;
const MAX_EDGE_DENSITY = 0.065;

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

/**
 * whiteBorder: share of the outer border that is near-white (1 = studio backdrop).
 * edgeDensity: share of pixels on a sharp edge; printed text and busy collages are high.
 */
async function photoStats(buf: Buffer): Promise<{ whiteBorder: number; edgeDensity: number }> {
  const N = 128;
  const BAND = 6;
  const { data, info } = await sharp(buf)
    .flatten({ background: "#ffffff" })
    .resize(N, N, { fit: "fill" })
    .toColourspace("srgb")
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const ch = info.channels;
  const lum = (x: number, y: number) => {
    const i = (y * N + x) * ch;
    return 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2];
  };
  let white = 0;
  let border = 0;
  let edges = 0;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if (x < BAND || x >= N - BAND || y < BAND || y >= N - BAND) {
        const i = (y * N + x) * ch;
        border++;
        if (nearWhite(data[i], data[i + 1], data[i + 2])) white++;
      }
      if (x < N - 1 && y < N - 1) {
        const l = lum(x, y);
        if (Math.abs(l - lum(x + 1, y)) + Math.abs(l - lum(x, y + 1)) > 60) edges++;
      }
    }
  }
  return { whiteBorder: white / border, edgeDensity: edges / (N * N) };
}

const isStudioShot = (s: { whiteBorder: number; edgeDensity: number }) =>
  s.whiteBorder >= MIN_WHITE_BORDER && s.edgeDensity <= MAX_EDGE_DENSITY;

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

type Rendered = { kind: "image"; bytes: Uint8Array } | { kind: "fallback" };

/** The photos to choose from: the product's current photo first, then its alternates. */
async function photoChoices(src: string): Promise<string[] | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog");
  const { data } = await createPublicClient()
    .from("products")
    .select("image_candidates")
    .eq("image_url", src)
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  return [...new Set([src, ...(data.image_candidates ?? [])])].slice(0, MAX_CANDIDATES);
}

/**
 * Cached by its arguments: a new set of alternates or a new PIPELINE_VERSION
 * builds a fresh photo; otherwise the processed photo is reused indefinitely.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- version only keys the cache
async function render(urls: string[], version: number): Promise<Rendered> {
  "use cache";
  cacheLife("max");
  cacheTag("product-images");

  // Google's order, current photo first: take the first studio shot. If there
  // is none, keep Google's main photo: the alternates are then usually
  // lifestyle shots or marketing graphics, which look worse.
  let first: Buffer | null = null;
  let chosen: Buffer | null = null;
  for (const url of urls) {
    const buf = await download(url);
    if (!buf) continue;
    first ??= buf;
    const stats = await photoStats(buf).catch(() => null);
    if (stats && isStudioShot(stats)) {
      chosen = buf;
      break;
    }
  }
  const best = chosen ?? first;
  if (!best) return { kind: "fallback" };

  try {
    return { kind: "image", bytes: new Uint8Array(await normalize(best)) };
  } catch {
    return { kind: "fallback" };
  }
}

export async function GET(req: NextRequest) {
  const src = req.nextUrl.searchParams.get("u");
  if (!src || src.length > 2048) return new Response("Bad request", { status: 400 });

  const urls = await photoChoices(src);
  if (!urls) return new Response("Not found", { status: 404 });
  const result = await render(urls, PIPELINE_VERSION);
  // Couldn't fetch or process it: send the browser to the original photo.
  if (result.kind === "fallback") return Response.redirect(src, 302);

  return new Response(Buffer.from(result.bytes), {
    headers: {
      "content-type": "image/webp",
      // A day, so a better photo picked after a price check shows up within a day.
      "cache-control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
