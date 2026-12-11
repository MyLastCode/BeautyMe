import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/cn";
import { discountPercent, formatMoney } from "@/lib/format";
import type { ProductSummary } from "@/lib/types";
import { ProductImage } from "./ProductImage";

export function ProductCard({
  product,
  tone = "butter",
  imageClassName = "h-36",
  className,
}: {
  product: ProductSummary;
  tone?: "butter" | "blush";
  imageClassName?: string;
  className?: string;
}) {
  const pct =
    product.lowest_price != null
      ? discountPercent(product.lowest_price, product.best_list_price)
      : null;

  return (
    <Link
      href={`/product/${product.slug}`}
      className={cn(
        "group flex flex-col rounded-card border border-cocoa-800/10 bg-white p-3 transition-shadow hover:shadow-tile",
        className,
      )}
    >
      <div className="relative">
        <ProductImage
          src={product.image_url}
          alt={`${product.brand} ${product.name}`}
          tone={tone}
          className={imageClassName}
        />
        {pct && (
          <Badge variant="discount" className="absolute left-2 top-2">
            {pct}% off
          </Badge>
        )}
      </div>
      <p className="mt-2.5 text-caption font-medium uppercase tracking-wider text-cocoa-400">
        {product.brand}
      </p>
      <h3 className="mt-0.5 line-clamp-2 font-sans text-body font-semibold group-hover:text-cocoa-600">
        {product.name}
      </h3>
      <p className="mt-auto pt-1.5 text-price-m font-semibold tabular-nums">
        {product.lowest_price != null ? formatMoney(product.lowest_price) : "Out of stock"}
      </p>
      <p className="text-small text-cocoa-600">
        {product.lowest_price != null
          ? `Lowest of ${product.retailer_count} ${product.retailer_count === 1 ? "store" : "stores"}`
          : "Check back soon"}
      </p>
    </Link>
  );
}
