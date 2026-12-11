import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createPublicClient } from "@/lib/supabase/public";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Outbound "Buy" link: log the click, then 302 to the store
 * (affiliate URL when we have one). Linked with a plain <a>, not <Link>.
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/go/[listingId]">) {
  const { listingId } = await ctx.params;
  const home = new URL("/", request.url);
  if (!UUID.test(listingId)) return NextResponse.redirect(home, 302);

  const { data: listing, error } = await createPublicClient()
    .from("listings")
    .select("id, url, affiliate_url")
    .eq("id", listingId)
    .maybeSingle();

  if (error || !listing) return NextResponse.redirect(home, 302);

  const target = safeHttpUrl(listing.affiliate_url) ?? safeHttpUrl(listing.url);
  if (!target) return NextResponse.redirect(home, 302);

  // Click logging needs the service-role key; skip quietly until it's configured.
  const admin = createAdminClient();
  if (admin) {
    const { error: logError } = await admin.from("affiliate_clicks").insert({ listing_id: listing.id });
    if (logError) console.error("affiliate click log failed:", logError.message);
  }

  const res = NextResponse.redirect(target, 302);
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}

/** Only ever redirect to http(s) URLs stored in our own database. */
function safeHttpUrl(value: string | null) {
  if (!value) return null;
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:" ? u : null;
  } catch {
    return null;
  }
}
