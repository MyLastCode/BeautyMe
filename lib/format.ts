const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

const usdWhole = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

/** $24.00 */
export function formatMoney(value: number) {
  return usd.format(value);
}

/** $1,284 (no cents, for big stats) */
export function formatMoneyWhole(value: number) {
  return usdWhole.format(value);
}

/** Whole-number percent off, or null when there is no discount. */
export function discountPercent(price: number, listPrice?: number | null) {
  if (!listPrice || listPrice <= price) return null;
  return Math.round(((listPrice - price) / listPrice) * 100);
}
