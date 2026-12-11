// check-alerts (spec §5.5): email users whose watched price dropped.
// Called by fetch-prices after each refresh, with the x-cron-secret header.
//
// No duplicates: claim_due_alerts() marks each alert as notified at the new
// price in the same statement that selects it (24h + lower-price rules), and
// Resend gets an Idempotency-Key per alert+price. If every send for an alert
// fails, release_alert() restores the old state so the next run retries.
//
// Secrets: RESEND_API_KEY (email is off without it), EMAIL_FROM, SITE_URL,
// MAILING_ADDRESS (CAN-SPAM postal address, shown in the footer).

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { alertEmail, unsubscribeUrls } from "../_shared/alertEmail.ts";
import { hasSecret, json } from "../_shared/http.ts";
import { supabaseAdmin } from "../_shared/supabaseAdmin.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const EMAIL_FROM = Deno.env.get("EMAIL_FROM") ?? "Glow & Save <onboarding@resend.dev>";
const SITE_URL = (Deno.env.get("SITE_URL") ?? "http://localhost:3000").replace(/\/+$/, "");
const MAILING_ADDRESS = Deno.env.get("MAILING_ADDRESS") ?? undefined;
const BATCH = 100;

interface Claimed {
  alert_id: string;
  alert_type: string;
  target_price: number | null;
  price: number;
  previous_price: number | null;
  listing_id: string;
  retailer_name: string;
  product_name: string;
  product_brand: string;
  product_slug: string;
  product_image: string | null;
  variant_label: string | null;
  send_email: boolean;
  send_sms: boolean;
  email: string | null;
  unsubscribe_token: string;
  old_notified_price: number | null;
  old_notified_at: string | null;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const db = supabaseAdmin();
  if (!(await hasSecret(db, req, "x-cron-secret", "cron_secret"))) {
    return json({ error: "unauthorized" }, 401);
  }

  const emailEnabled = RESEND_API_KEY.length > 0;
  const smsEnabled = false; // Milestone 6 (Twilio)
  if (!emailEnabled && !smsEnabled) {
    return json({ claimed: 0, emailsSent: 0, failed: 0, note: "no channel configured (RESEND_API_KEY missing)" });
  }

  const { data, error } = await db.rpc("claim_due_alerts", {
    p_email_enabled: emailEnabled,
    p_sms_enabled: smsEnabled,
    p_limit: BATCH,
  });
  if (error) return json({ error: `claim_due_alerts: ${error.message}` }, 500);

  const summary = { claimed: 0, emailsSent: 0, failed: 0, released: 0 };
  for (const a of (data ?? []) as Claimed[]) {
    summary.claimed++;
    let delivered = false;

    if (a.send_email && a.email) {
      const res = await sendEmail(a);
      await db.from("alert_notifications").insert({
        alert_id: a.alert_id,
        channel: "email",
        price: a.price,
        previous_price: a.previous_price,
        listing_id: a.listing_id,
        provider_id: res.id,
        status: res.ok ? "sent" : "failed",
        error: res.error,
      });
      if (res.ok) {
        delivered = true;
        summary.emailsSent++;
      } else {
        summary.failed++;
      }
    }

    if (!delivered) {
      await db.rpc("release_alert", {
        p_alert_id: a.alert_id,
        p_price: a.old_notified_price,
        p_at: a.old_notified_at,
      });
      summary.released++;
    }
  }

  console.log("check-alerts", JSON.stringify(summary));
  return json(summary);
});

async function sendEmail(a: Claimed): Promise<{ ok: boolean; id: string | null; error: string | null }> {
  const { subject, html, text } = alertEmail({
    siteUrl: SITE_URL,
    brand: a.product_brand,
    productName: a.product_name,
    variantLabel: a.variant_label,
    imageUrl: a.product_image,
    price: Number(a.price),
    previousPrice: a.previous_price == null ? null : Number(a.previous_price),
    retailer: a.retailer_name,
    listingId: a.listing_id,
    productSlug: a.product_slug,
    alertType: a.alert_type,
    targetPrice: a.target_price == null ? null : Number(a.target_price),
    unsubscribeToken: a.unsubscribe_token,
    mailingAddress: MAILING_ADDRESS,
  });
  const oneClick = unsubscribeUrls(SITE_URL, a.unsubscribe_token).oneClick;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
        // Same alert + same price = same email; Resend drops repeats for 24h.
        "Idempotency-Key": `alert-${a.alert_id}-${a.price}`,
      },
      body: JSON.stringify({
        from: EMAIL_FROM,
        to: [a.email],
        subject,
        html,
        text,
        headers: {
          "List-Unsubscribe": `<${oneClick}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, id: null, error: `Resend ${res.status}: ${String(body.message ?? "").slice(0, 300)}` };
    return { ok: true, id: typeof body.id === "string" ? body.id : null, error: null };
  } catch (e) {
    return { ok: false, id: null, error: String(e instanceof Error ? e.message : e).slice(0, 300) };
  }
}
