import "server-only";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type AlertStatus = "hit" | "watching" | "paused";

export interface WatchedAlert {
  id: string;
  variantId: string;
  alertType: "target" | "any_drop";
  targetPrice: number | null;
  minDropPct: number;
  baselinePrice: number | null;
  notifyEmail: boolean;
  isActive: boolean;
  lastNotifiedAt: string | null;
  status: AlertStatus;
  product: { id: string; slug: string; brand: string; name: string; imageUrl: string | null };
  variantLabel: string | null;
  /** Cheapest in-stock offer right now. */
  bestPrice: number | null;
  bestListingId: string | null;
  bestRetailer: string | null;
}

export interface Profile {
  email: string | null;
  displayName: string | null;
  emailOptIn: boolean;
}

/** Same rule check-alerts uses, so the watchlist badge matches what triggers an email. */
export function alertStatus(a: {
  isActive: boolean;
  alertType: string;
  targetPrice: number | null;
  baselinePrice: number | null;
  minDropPct: number;
  bestPrice: number | null;
}): AlertStatus {
  if (!a.isActive) return "paused";
  if (a.bestPrice == null) return "watching";
  if (a.alertType === "target") return a.targetPrice != null && a.bestPrice <= a.targetPrice ? "hit" : "watching";
  return a.baselinePrice != null && a.bestPrice <= a.baselinePrice * (1 - a.minDropPct / 100) ? "hit" : "watching";
}

export function variantLabel(v: { shade: string | null; size_label: string | null }) {
  return [v.shade, v.size_label].filter(Boolean).join(" · ") || null;
}

const ALERT_COLUMNS = `
  id, variant_id, alert_type, target_price, min_drop_pct, baseline_price, notify_email,
  is_active, last_notified_at, created_at,
  variant:product_variants!inner ( id, shade, size_label,
    product:products!inner ( id, slug, brand, name, image_url ) )
`;

/** The signed-in user's alerts, newest first (RLS limits rows to their own). */
export async function getMyAlerts(): Promise<WatchedAlert[]> {
  const user = await getSessionUser();
  if (!user) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("price_alerts")
    .select(ALERT_COLUMNS)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`load alerts: ${error.message}`);
  return withBestPrices(supabase, data ?? []);
}

/** The user's alert on one variant, if any. */
export async function getMyAlertForVariant(variantId: string): Promise<WatchedAlert | null> {
  const user = await getSessionUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("price_alerts")
    .select(ALERT_COLUMNS)
    .eq("user_id", user.id)
    .eq("variant_id", variantId)
    .maybeSingle();
  if (error) throw new Error(`load alert: ${error.message}`);
  if (!data) return null;
  return (await withBestPrices(supabase, [data]))[0] ?? null;
}

export async function getMyProfile(): Promise<Profile | null> {
  const user = await getSessionUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("display_name, email_opt_in")
    .eq("id", user.id)
    .maybeSingle();
  if (error) throw new Error(`load profile: ${error.message}`);
  return {
    email: user.email,
    displayName: data?.display_name ?? null,
    emailOptIn: data?.email_opt_in ?? true,
  };
}

type Supabase = Awaited<ReturnType<typeof createClient>>;
type AlertRow = {
  id: string;
  variant_id: string;
  alert_type: string;
  target_price: number | null;
  min_drop_pct: number;
  baseline_price: number | null;
  notify_email: boolean;
  is_active: boolean;
  last_notified_at: string | null;
  variant: {
    id: string;
    shade: string | null;
    size_label: string | null;
    product: { id: string; slug: string; brand: string; name: string; image_url: string | null };
  };
};

async function withBestPrices(supabase: Supabase, rows: AlertRow[]): Promise<WatchedAlert[]> {
  if (rows.length === 0) return [];
  const variantIds = [...new Set(rows.map((r) => r.variant_id))];
  const { data: best, error } = await supabase
    .from("v_variant_best_price")
    .select("variant_id, best_price, listing_id, retailer_id")
    .in("variant_id", variantIds);
  if (error) throw new Error(`load best prices: ${error.message}`);

  const retailerIds = [...new Set((best ?? []).map((b) => b.retailer_id).filter((id): id is string => !!id))];
  const { data: retailers } = retailerIds.length
    ? await supabase.from("retailers").select("id, name").in("id", retailerIds)
    : { data: [] as { id: string; name: string }[] };
  const retailerName = new Map((retailers ?? []).map((r) => [r.id, r.name]));
  const bestByVariant = new Map((best ?? []).map((b) => [b.variant_id, b]));

  return rows.map((r) => {
    const b = bestByVariant.get(r.variant_id);
    const base = {
      isActive: r.is_active,
      alertType: r.alert_type,
      targetPrice: r.target_price,
      baselinePrice: r.baseline_price,
      minDropPct: r.min_drop_pct,
      bestPrice: b?.best_price ?? null,
    };
    return {
      id: r.id,
      variantId: r.variant_id,
      alertType: r.alert_type === "any_drop" ? "any_drop" : "target",
      targetPrice: r.target_price,
      minDropPct: r.min_drop_pct,
      baselinePrice: r.baseline_price,
      notifyEmail: r.notify_email,
      isActive: r.is_active,
      lastNotifiedAt: r.last_notified_at,
      status: alertStatus(base),
      product: {
        id: r.variant.product.id,
        slug: r.variant.product.slug,
        brand: r.variant.product.brand,
        name: r.variant.product.name,
        imageUrl: r.variant.product.image_url,
      },
      variantLabel: variantLabel(r.variant),
      bestPrice: b?.best_price ?? null,
      bestListingId: b?.listing_id ?? null,
      bestRetailer: b?.retailer_id ? (retailerName.get(b.retailer_id) ?? null) : null,
    };
  });
}
