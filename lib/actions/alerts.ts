"use server";

import { refresh, revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type SaveAlertState =
  | { status: "idle" }
  | { status: "saved"; mode: "target" | "any_drop"; target: number | null }
  | { status: "auth" }
  | { status: "error"; message: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ANY_DROP_PCT = 5;

/**
 * Create or update the signed-in user's alert for one variant. Accepts a
 * variantId, or a productId (search results), in which case the variant with
 * the cheapest current price is used. Text alerts arrive in Milestone 6, so
 * notify_sms stays off for now.
 */
export async function saveAlert(_prev: SaveAlertState, formData: FormData): Promise<SaveAlertState> {
  const user = await getSessionUser();
  if (!user) return { status: "auth" };

  const mode = formData.get("mode") === "any_drop" ? "any_drop" : "target";
  const variantIdIn = String(formData.get("variantId") ?? "");
  const productIdIn = String(formData.get("productId") ?? "");
  const notifyEmail = formData.get("notifyEmail") === "on";

  let target: number | null = null;
  if (mode === "target") {
    target = Number(String(formData.get("target") ?? "").replace(/[$,\s]/g, ""));
    if (!Number.isFinite(target) || target <= 0 || target >= 100_000) {
      return { status: "error", message: "Enter a target price above $0." };
    }
    target = Math.round(target * 100) / 100;
  }
  if (!notifyEmail) {
    return { status: "error", message: "Choose how we should tell you (email for now)." };
  }

  const supabase = await createClient();
  const variantId = UUID_RE.test(variantIdIn)
    ? variantIdIn
    : UUID_RE.test(productIdIn)
      ? await cheapestVariant(supabase, productIdIn)
      : null;
  if (!variantId) return { status: "error", message: "We couldn't find that product." };

  const { data: best } = await supabase
    .from("v_variant_best_price")
    .select("best_price")
    .eq("variant_id", variantId)
    .maybeSingle();
  const baseline = best?.best_price ?? null;
  if (mode === "any_drop" && baseline == null) {
    return { status: "error", message: "No store has this in stock right now. Set a target price instead." };
  }

  const fields = {
    alert_type: mode,
    target_price: target,
    min_drop_pct: ANY_DROP_PCT,
    notify_email: notifyEmail,
    notify_sms: false,
    baseline_price: baseline,
    is_active: true,
  };

  // Not upsert: users may update only the settings columns, never user_id/variant_id.
  const { data: existing } = await supabase
    .from("price_alerts")
    .select("id")
    .eq("user_id", user.id)
    .eq("variant_id", variantId)
    .maybeSingle();
  const { error } = existing
    ? await supabase.from("price_alerts").update(fields).eq("id", existing.id)
    : await supabase.from("price_alerts").insert({ ...fields, user_id: user.id, variant_id: variantId });
  if (error) {
    console.error("saveAlert:", error.message);
    return { status: "error", message: "We couldn't save your alert. Please try again." };
  }

  revalidatePath("/watchlist");
  refresh();
  return { status: "saved", mode, target };
}

export async function setAlertActive(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const active = formData.get("active") === "true";
  if (!UUID_RE.test(id) || !(await getSessionUser())) return;
  const supabase = await createClient();
  await supabase.from("price_alerts").update({ is_active: active }).eq("id", id); // RLS: own rows only
  revalidatePath("/watchlist");
  refresh();
}

export async function deleteAlert(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!UUID_RE.test(id) || !(await getSessionUser())) return;
  const supabase = await createClient();
  await supabase.from("price_alerts").delete().eq("id", id); // RLS: own rows only
  revalidatePath("/watchlist");
  refresh();
}

export async function setEmailOptIn(formData: FormData) {
  const user = await getSessionUser();
  if (!user) return;
  const on = formData.get("emailOptIn") === "on";
  const supabase = await createClient();
  await supabase.from("profiles").update({ email_opt_in: on }).eq("id", user.id);
  revalidatePath("/watchlist");
  revalidatePath("/settings");
  refresh();
}

export async function setDisplayName(formData: FormData) {
  const user = await getSessionUser();
  if (!user) return;
  const name = String(formData.get("displayName") ?? "").trim().slice(0, 60) || null;
  const supabase = await createClient();
  await supabase.from("profiles").update({ display_name: name }).eq("id", user.id);
  revalidatePath("/settings");
  refresh();
}

async function cheapestVariant(supabase: Awaited<ReturnType<typeof createClient>>, productId: string) {
  const { data: variants } = await supabase
    .from("product_variants")
    .select("id, is_default")
    .eq("product_id", productId);
  if (!variants?.length) return null;
  const { data: best } = await supabase
    .from("v_variant_best_price")
    .select("variant_id, best_price")
    .in("variant_id", variants.map((v) => v.id))
    .order("best_price", { ascending: true })
    .limit(1);
  return best?.[0]?.variant_id ?? variants.find((v) => v.is_default)?.id ?? variants[0].id;
}
