import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/cn";
import { discountPercent } from "@/lib/format";
import type { ProductSummary } from "@/lib/types";
import { CardPrice, storeCountLabel } from "./CardPrice";
import { ProductImage } from "./ProductImage";

/** Compact product card. Hierarchy: price first, then what it is, then where. */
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
    product.lowest_price != null ? discountPercent(product.lowest_price, product.best_list_price) : null;

  return (
    <Link
      href={`/product/${product.slug}`}
      className={cn(
        "group flex flex-col rounded-card border border-cocoa-800/10 bg-white p-3 card-lift",
        className,
      )}
    >
      <div className="relative">
        <ProductImage
          src={product.image_url}
          alt={`${product.brand} ${product.name}`}
          tone={tone}
          className={imageClassName}
          morph={product.slug}
        />
        {pct && (
          <Badge variant="discount" className="absolute left-2 top-2">
            {pct}% off
          </Badge>
        )}
      </div>
      <CardPrice product={product} className="mt-2.5" />
      <h3 className="mt-1 line-clamp-2 font-sans text-small text-cocoa-800 group-hover:text-cocoa-600">
        <span className="font-semibold">{product.brand}</span> {product.name}
      </h3>
      <p className="mt-auto pt-1.5 text-caption font-medium text-cocoa-600">{storeCountLabel(product)}</p>
    </Link>
  );
}
