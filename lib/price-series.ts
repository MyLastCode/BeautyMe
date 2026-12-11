import type { HistoryPoint, Listing } from "@/lib/data/catalog";

export interface PricePoint {
  /** epoch ms */
  t: number;
  price: number;
}

/**
 * Best (lowest in-stock) price across a variant's listings over time, as a step
 * series: one point each time the best price changed. Built by replaying each
 * listing's price_history in time order.
 */
export function bestPriceSeries(listings: Listing[], history: HistoryPoint[]): PricePoint[] {
  const ids = new Set(listings.map((l) => l.id));
  const events = history
    .filter((h) => ids.has(h.listing_id))
    .map((h) => ({ ...h, t: new Date(h.recorded_at).getTime() }))
    .sort((a, b) => a.t - b.t);

  const state = new Map<string, { price: number; inStock: boolean }>();
  const points: PricePoint[] = [];

  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    state.set(e.listing_id, { price: e.price, inStock: e.in_stock });
    // Apply every event at the same instant before taking the minimum.
    if (i + 1 < events.length && events[i + 1].t === e.t) continue;

    let best = Infinity;
    for (const s of state.values()) if (s.inStock && s.price < best) best = s.price;
    if (best === Infinity) continue;
    if (points.at(-1)?.price !== best) points.push({ t: e.t, price: best });
  }
  return points;
}

/**
 * Clip a step series to the last `days` days ending at `now`: the price in
 * effect at the window start becomes its first point, and the current price is
 * carried forward to `now`.
 */
export function windowSeries(points: PricePoint[], days: number, now: number): PricePoint[] {
  if (points.length === 0) return [];
  const start = now - days * 86_400_000;
  const before = points.filter((p) => p.t <= start).at(-1);
  const inside = points.filter((p) => p.t > start && p.t <= now);
  const out: PricePoint[] = [];
  if (before) out.push({ t: start, price: before.price });
  out.push(...inside);
  const last = out.at(-1);
  if (last && last.t < now) out.push({ t: now, price: last.price });
  return out;
}
