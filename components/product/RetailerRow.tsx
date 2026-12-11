import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import type { Listing } from "@/lib/data/catalog";
import { formatMoney, initials } from "@/lib/format";

export function shippingNote(l: Listing) {
  if (l.shipping_cost === 0) return "Free shipping";
  if (l.shipping_cost != null && l.shipping_cost > 0) return `+${formatMoney(l.shipping_cost)} shipping`;
  const threshold = l.retailer.free_shipping_threshold;
  if (threshold === 0) return "Free shipping";
  if (threshold != null) return `Free shipping over ${formatMoney(threshold)}`;
  return "Shipping at checkout";
}

export function RetailerLogo({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-full border border-cocoa-800/10 bg-white text-caption font-semibold text-cocoa-600",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

export function RetailerRow({ listing, isBest }: { listing: Listing; isBest: boolean }) {
  const out = !listing.in_stock || listing.current_price == null;

  return (
    <li
      className={cn(
        "flex items-center gap-3 rounded-control px-3.5 py-2.5",
        isBest && "bg-butter-100",
        out && "opacity-50",
      )}
    >
      <RetailerLogo name={listing.retailer.name} className="max-sm:hidden" />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-body font-semibold">
          {listing.retailer.name}
          {isBest && <Badge variant="lowest">Lowest price</Badge>}
        </p>
        <p className="text-small text-cocoa-600">
          {out ? "Out of stock" : `In stock · ${shippingNote(listing)}`}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-3">
        <p className="text-price-m font-semibold tabular-nums">
          {listing.current_price != null ? formatMoney(listing.current_price) : "—"}
        </p>
      {out ? (
        <span className={buttonClasses({ variant: "secondary", size: "sm", className: "pointer-events-none" })} aria-hidden>
          Buy
        </span>
      ) : (
        <a
          href={`/go/${listing.id}`}
          rel="nofollow sponsored noopener"
          target="_blank"
          className={buttonClasses({ variant: isBest ? "primary" : "secondary", size: "sm" })}
        >
          Buy<span className="sr-only"> at {listing.retailer.name} (opens in a new tab)</span>
        </a>
      )}
      </div>
    </li>
  );
}
