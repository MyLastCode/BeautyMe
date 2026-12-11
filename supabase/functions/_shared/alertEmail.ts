// Price-drop email (CLAUDE.md §5 "email template"): 600px, butter-50 page, white
// card, old price struck through, new price large, discount badge, Buy button,
// Manage alerts + Unsubscribe links. Email clients ignore CSS variables and
// <style> blocks, so the design tokens are repeated here as inline values.

const T = {
  butter50: "#FFFDF5",
  butter100: "#FFF8E1",
  blush100: "#FCE4EA",
  blush300: "#F2AFC0",
  cocoa400: "#A47864",
  cocoa500: "#8B5E4A",
  cocoa600: "#6B4434",
  cocoa800: "#3E2A22",
  serif: "Georgia, 'Times New Roman', serif",
  sans: "'Helvetica Neue', Helvetica, Arial, sans-serif",
};

export interface AlertEmailInput {
  siteUrl: string;
  brand: string;
  productName: string;
  variantLabel: string | null;
  imageUrl: string | null;
  price: number;
  previousPrice: number | null;
  retailer: string;
  listingId: string;
  productSlug: string;
  alertType: string;
  targetPrice: number | null;
  unsubscribeToken: string;
  mailingAddress?: string;
}

const money = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export function unsubscribeUrls(siteUrl: string, token: string) {
  const t = encodeURIComponent(token);
  return { page: `${siteUrl}/unsubscribe?token=${t}`, oneClick: `${siteUrl}/unsubscribe/one-click?token=${t}` };
}

export function alertEmail(i: AlertEmailInput) {
  const title = `${i.brand} ${i.productName}`;
  const was = i.previousPrice != null && i.previousPrice > i.price ? i.previousPrice : null;
  const pct = was ? Math.round((1 - i.price / was) * 100) : null;
  const buyUrl = `${i.siteUrl}/go/${i.listingId}`;
  const productUrl = `${i.siteUrl}/product/${encodeURIComponent(i.productSlug)}`;
  const manageUrl = `${i.siteUrl}/watchlist`;
  const unsub = unsubscribeUrls(i.siteUrl, i.unsubscribeToken).page;

  const subject = `Price drop: ${title} is now ${money(i.price)} at ${i.retailer}`;
  const reason =
    i.alertType === "target" && i.targetPrice != null
      ? `It's at or below your target of ${money(i.targetPrice)}.`
      : "The price dropped since we last checked.";

  const text = [
    `${title}${i.variantLabel ? ` (${i.variantLabel})` : ""} is now ${money(i.price)} at ${i.retailer}${was ? ` (was ${money(was)})` : ""}.`,
    reason,
    "",
    `Buy at ${i.retailer}: ${buyUrl}`,
    `See all prices: ${productUrl}`,
    "",
    "Prices can change quickly; check the store before you buy.",
    `Manage alerts: ${manageUrl}`,
    `Unsubscribe: ${unsub}`,
    i.mailingAddress ? `\n${i.mailingAddress}` : "",
  ].join("\n");

  const image = i.imageUrl
    ? `<img src="${esc(i.imageUrl)}" width="160" height="160" alt="${esc(title)}" style="display:block;width:160px;height:160px;object-fit:contain;border-radius:16px;background:${T.butter100};margin:0 auto 20px">`
    : "";

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:${T.butter50};">
<div style="display:none;max-height:0;overflow:hidden">${esc(`${title} is now ${money(i.price)} at ${i.retailer}.`)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${T.butter50};">
<tr><td align="center" style="padding:32px 16px;">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;">
    <tr><td style="padding:0 8px 16px;font-family:${T.serif};font-size:22px;font-weight:600;color:${T.cocoa800};">
      <span style="color:${T.blush300};">&#10022;</span> Glow &amp; Save
    </td></tr>
    <tr><td style="background:#ffffff;border:1px solid rgba(62,42,34,0.1);border-radius:24px;padding:32px;font-family:${T.sans};color:${T.cocoa800};text-align:center;">
      <p style="margin:0 0 16px;font-size:14px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:${T.cocoa600};">Price drop alert</p>
      ${image}
      <p style="margin:0;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:${T.cocoa400};">${esc(i.brand)}</p>
      <h1 style="margin:4px 0 0;font-family:${T.serif};font-size:24px;line-height:32px;font-weight:600;color:${T.cocoa800};">${esc(i.productName)}</h1>
      ${i.variantLabel ? `<p style="margin:4px 0 0;font-size:14px;color:${T.cocoa600};">${esc(i.variantLabel)}</p>` : ""}
      <p style="margin:20px 0 0;">
        <span style="font-size:36px;line-height:44px;font-weight:600;color:${T.cocoa800};">${money(i.price)}</span>
        ${was ? `<span style="font-size:18px;color:${T.cocoa600};text-decoration:line-through;margin-left:8px;">${money(was)}</span>` : ""}
        ${pct && pct > 0 ? `<span style="display:inline-block;margin-left:8px;padding:2px 10px;border-radius:999px;background:${T.blush300};font-size:12px;font-weight:600;color:${T.cocoa800};vertical-align:middle;">${pct}% off</span>` : ""}
      </p>
      <p style="margin:6px 0 0;font-size:16px;color:${T.cocoa600};">at ${esc(i.retailer)}. ${esc(reason)}</p>
      <table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px auto 0;"><tr>
        <td style="border-radius:14px;background:${T.cocoa500};">
          <a href="${esc(buyUrl)}" style="display:inline-block;padding:14px 28px;font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:14px;">Buy at ${esc(i.retailer)}</a>
        </td></tr></table>
      <p style="margin:16px 0 0;font-size:14px;"><a href="${esc(productUrl)}" style="color:${T.cocoa500};">Compare all stores</a></p>
      <p style="margin:20px 0 0;font-size:12px;color:${T.cocoa400};">Prices can change quickly. Check the store before you buy.</p>
    </td></tr>
    <tr><td style="padding:20px 8px 0;font-family:${T.sans};font-size:12px;line-height:18px;color:${T.cocoa600};text-align:center;">
      You're getting this because you set a price alert on Glow &amp; Save.<br>
      <a href="${esc(manageUrl)}" style="color:${T.cocoa600};">Manage alerts</a> &middot;
      <a href="${esc(unsub)}" style="color:${T.cocoa600};">Unsubscribe</a><br>
      We may earn a commission when you buy through our links.
      ${i.mailingAddress ? `<br>${esc(i.mailingAddress)}` : ""}
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;

  return { subject, html, text };
}
