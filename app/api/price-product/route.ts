import { createHash } from "node:crypto";
import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/env";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * "Check prices" on a catalog product that has none yet. Asks the
 * search-and-ingest Edge Function to price that one product (2 SerpApi
 * searches); the function enforces rate limits, the cache and the budget.
 */
export async function POST(request: NextRequest) {
  // Only our own pages may trigger paid lookups.
  if (request.headers.get("sec-fetch-site") !== "same-origin") {
    return NextResponse.json({ status: "forbidden" }, { status: 403 });
  }

  const secret = process.env.INGEST_SECRET;
  if (!secret) return NextResponse.json({ status: "unavailable" }, { status: 503 });

  const body = await request.json().catch(() => ({}));
  const productId = typeof body.productId === "string" ? body.productId : "";
  if (!UUID_RE.test(productId)) return NextResponse.json({ status: "invalid" }, { status: 400 });

  // Rate limiting is per visitor, but we never store raw IP addresses.
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  const ipHash = createHash("sha256").update(`${secret}:${ip}`).digest("hex").slice(0, 32);

  let res: Response;
  try {
    res = await fetch(`${supabaseUrl}/functions/v1/search-and-ingest`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: supabaseAnonKey, "x-ingest-secret": secret },
      body: JSON.stringify({ productId, ipHash }),
      signal: AbortSignal.timeout(60_000),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ status: "error" }, { status: 502 });
  }

  const data = (await res.json().catch(() => ({}))) as { status?: string; productIds?: string[] };
  const found = Array.isArray(data.productIds) && data.productIds.length > 0;

  // Prices or a "not found" note were saved: make the next catalog read fresh.
  if (data.status === "ok") revalidateTag("catalog", { expire: 0 });

  return NextResponse.json({ status: data.status ?? "error", found }, { status: res.ok ? 200 : res.status });
}
