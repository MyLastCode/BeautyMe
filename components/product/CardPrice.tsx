import { cn } from "@/lib/cn";
import { discountPercent, formatMoney } from "@/lib/format";
import type { ProductSummary } from "@/lib/types";

/**
 * The headline of a product card: the lowest price, large, with the
 * like-for-like "was" price struck through beside it when there's a discount.
 */
export function CardPrice({ product, className }: { product: ProductSummary; className?: string }) {
  const price = product.lowest_price;
  if (!product.is_priced) {
    return <p className={cn("text-body font-semibold text-cocoa-500", className)}>See prices</p>;
  }
  if (price == null) {
    return <p className={cn("text-price-m font-semibold text-cocoa-600", className)}>Out of stock</p>;
  }
  const was = discountPercent(price, product.best_list_price) ? product.best_list_price : null;

  return (
    <p className={cn("flex flex-wrap items-baseline gap-x-2", className)}>
      {/* Phones show cards two across, where Price L would crowd out the name. */}
      <span className="text-price-m font-semibold tracking-tight tabular-nums sm:text-price-l">{formatMoney(price)}</span>
      {was != null && (
        <s className="text-small text-cocoa-600 tabular-nums">
          <span className="sr-only">was </span>
          {formatMoney(was)}
        </s>
      )}
    </p>
  );
}

export function storeCountLabel(product: ProductSummary) {
  if (!product.is_priced) return "Prices not checked yet";
  if (product.lowest_price == null) return "Check back soon";
  const n = product.retailer_count;
  return `Lowest of ${n} ${n === 1 ? "store" : "stores"}`;
}
