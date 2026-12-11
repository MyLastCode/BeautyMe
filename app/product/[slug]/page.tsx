import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertForm } from "@/components/alerts/AlertForm";
import { BentoGrid } from "@/components/bento/BentoGrid";
import { BentoTile } from "@/components/bento/BentoTile";
import { CheckPrices } from "@/components/product/CheckPrices";
import { PriceChart } from "@/components/product/PriceChart";
import { ProductImage } from "@/components/product/ProductImage";
import { RetailerRow, shippingNote } from "@/components/product/RetailerRow";
import { VariantPicker } from "@/components/product/VariantPicker";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { BellIcon } from "@/components/ui/icons";
import { getSessionUser } from "@/lib/auth";
import { getMyAlertForVariant } from "@/lib/data/alerts";
import { getProductDetail, type Listing } from "@/lib/data/catalog";
import { discountPercent, formatMoney, formatTimeAgo } from "@/lib/format";
import { bestPriceSeries } from "@/lib/price-series";
import { requestTime } from "@/lib/request-time";
import { categoryLabel } from "@/lib/types";

const VISIBLE_STORES = 4;

export async function generateMetadata({ params }: PageProps<"/product/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const detail = await getProductDetail(slug);
  if (!detail) return { title: "Product not found" };
  const { brand, name, description } = detail.product;
  return {
    title: `${brand} ${name} — compare prices`,
    description: description ?? `Compare ${brand} ${name} prices across stores.`,
  };
}

/** In-stock offers cheapest first, out-of-stock last. */
function sortListings(listings: Listing[]) {
  return [...listings].sort((a, b) => {
    const aOut = !a.in_stock || a.current_price == null;
    const bOut = !b.in_stock || b.current_price == null;
    if (aOut !== bOut) return aOut ? 1 : -1;
    return (a.current_price ?? 0) - (b.current_price ?? 0) || (a.shipping_cost ?? 0) - (b.shipping_cost ?? 0);
  });
}

export default async function ProductPage({ params, searchParams }: PageProps<"/product/[slug]">) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const detail = await getProductDetail(slug);
  if (!detail || detail.variants.length === 0) notFound();

  const { product, isPriced, lookupFailedAt, variants, history, low90ByVariant, similar } = detail;
  const variantParam = typeof sp.variant === "string" ? sp.variant : undefined;
  const variant =
    variants.find((v) => v.id === variantParam) ?? variants.find((v) => v.is_default) ?? variants[0];

  const listings = sortListings(detail.listings.filter((l) => l.variant_id === variant.id));
  const best = listings.find((l) => l.in_stock && l.current_price != null);
  const bestPrice = best?.current_price ?? null;
  const pct = best && bestPrice != null ? discountPercent(bestPrice, best.list_price) : null;
  const low90 = low90ByVariant[variant.id] ?? null;
  const series = bestPriceSeries(listings, history);

  const [now, user, myAlert] = await Promise.all([
    requestTime(),
    getSessionUser(),
    getMyAlertForVariant(variant.id),
  ]);
  const lastChecked = listings
    .map((l) => l.last_checked_at)
    .filter((t): t is string => t != null)
    .sort()
    .at(-1);

  const variantLabel = [variant.shade, variant.size_label].filter(Boolean).join(" · ");
  const fullName = `${product.brand} ${product.name}`;
  const returnTo = `/product/${product.slug}${variant.is_default ? "" : `?variant=${variant.id}`}`;
  const visible = listings.slice(0, VISIBLE_STORES);
  const hidden = listings.slice(VISIBLE_STORES);

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-4 text-small text-cocoa-600">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/" className="hover:text-cocoa-800">Home</Link>
          </li>
          <li aria-hidden>/</li>
          <li>
            <Link href={`/search?category=${product.category}`} className="hover:text-cocoa-800">
              {categoryLabel(product.category)}
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li aria-current="page" className="font-medium text-cocoa-800">{product.name}</li>
        </ol>
      </nav>

      <BentoGrid fluidRows>
        {/* Product hero — c0 r0, 6×2 */}
        <BentoTile cols={6} rows={2} aria-labelledby="product-title" className="gap-6 sm:flex-row">
          <ProductImage
            src={product.image_url}
            alt={fullName}
            className="h-56 w-full shrink-0 sm:h-auto sm:min-h-[260px] sm:w-[230px]"
            sizes="230px"
            morph={product.slug}
          />
          <div className="flex min-w-0 flex-1 flex-col">
            <p className="text-caption font-medium uppercase tracking-wider text-cocoa-400">{product.brand}</p>
            <h1 id="product-title" className="mt-1 text-h3 md:text-h2">{product.name}</h1>
            <div className="mt-4">
              <VariantPicker slug={product.slug} variants={variants} selected={variant} />
            </div>
            {lastChecked && (
              <p className="mt-auto pt-4 text-caption text-cocoa-600">
                Prices last checked {formatTimeAgo(lastChecked, now)}. Prices can change between checks.
              </p>
            )}
          </div>
        </BentoTile>

        {/* Best price — c6 r0, 3×2 */}
        <BentoTile cols={3} rows={2} tone="butter-100" aria-labelledby="best-price-title">
          <h2 id="best-price-title" className="sr-only">Best price</h2>
          {!isPriced ? (
            <>
              <p className="font-display text-h3">Compare prices</p>
              {lookupFailedAt ? (
                <p className="mt-2 text-body text-cocoa-600">
                  We looked, but couldn’t find this at the stores we check. We’ll try again later.
                </p>
              ) : (
                <CheckPrices productId={product.id} />
              )}
            </>
          ) : best && bestPrice != null ? (
            <>
              <Badge variant="lowest" className="self-start">Lowest price</Badge>
              <p className="mt-3 text-price-l font-semibold tabular-nums">{formatMoney(bestPrice)}</p>
              <p className="text-body text-cocoa-600">at {best.retailer.name}</p>
              {pct && best.list_price != null && (
                <p className="mt-2 flex items-center gap-2">
                  <s className="text-small text-cocoa-600 tabular-nums">
                    <span className="sr-only">Was </span>
                    {formatMoney(best.list_price)}
                  </s>
                  <Badge variant="discount">{pct}% off</Badge>
                </p>
              )}
              <div className="mt-auto pt-5">
                <a
                  href={`/go/${best.id}`}
                  rel="nofollow sponsored noopener"
                  target="_blank"
                  className={buttonClasses({ fullWidth: true })}
                >
                  Buy at {best.retailer.name}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
                <p className="mt-2 text-center text-caption text-cocoa-600">{shippingNote(best)}</p>
              </div>
            </>
          ) : (
            <>
              <p className="text-h3 font-display">Out of stock</p>
              <p className="mt-2 text-body text-cocoa-600">
                None of the stores we check have this in stock right now. Set an alert and we’ll tell you
                when it’s back.
              </p>
            </>
          )}
        </BentoTile>

        {/* Price alert — c9 r0, 3×2 */}
        <BentoTile cols={3} rows={2} tone="blush-200" id="price-alert" aria-labelledby="alert-title" className="group scroll-mt-6">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-full bg-white text-cocoa-500">
              <BellIcon size={18} className="origin-top group-hover:animate-wiggle" />
            </span>
            <h2 id="alert-title" className="text-h3">Want it cheaper?</h2>
          </div>
          <div className="mt-4 flex flex-1 flex-col">
            {!isPriced ? (
              <p className="text-body text-cocoa-600">
                Once we’ve checked prices for this product, you can set an alert here and we’ll email you
                when it drops.
              </p>
            ) : (
              <AlertForm
                key={variant.id}
                variantId={variant.id}
                currentPrice={bestPrice}
                returnTo={returnTo}
                signedIn={Boolean(user)}
                email={user?.email}
                existing={myAlert ? { mode: myAlert.alertType, target: myAlert.targetPrice } : null}
              />
            )}
          </div>
        </BentoTile>

        {/* Compare all stores — c0 r2, 9×2 */}
        <BentoTile cols={9} rows={2} aria-labelledby="compare-title">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="compare-title" className="text-h3">Compare all stores</h2>
            {variantLabel && <p className="text-small text-cocoa-600">{variantLabel}</p>}
          </div>
          {listings.length === 0 ? (
            <p className="mt-4 text-body text-cocoa-600">
              {isPriced
                ? "No stores carry this option yet."
                : "Store prices show up here once they’ve been checked."}
            </p>
          ) : (
            <>
              <ul className="mt-3 flex flex-col gap-1">
                {visible.map((l) => (
                  <RetailerRow key={l.id} listing={l} isBest={l.id === best?.id} />
                ))}
              </ul>
              {hidden.length > 0 && (
                <details className="group mt-1">
                  <summary className="cursor-pointer list-none px-3.5 py-2 text-small font-semibold text-cocoa-500 hover:text-cocoa-600 [&::-webkit-details-marker]:hidden">
                    <span className="group-open:hidden">
                      Show {hidden.length} more {hidden.length === 1 ? "store" : "stores"}
                    </span>
                    <span className="hidden group-open:inline">Show fewer stores</span>
                  </summary>
                  <ul className="flex flex-col gap-1">
                    {hidden.map((l) => (
                      <RetailerRow key={l.id} listing={l} isBest={false} />
                    ))}
                  </ul>
                </details>
              )}
            </>
          )}
        </BentoTile>

        {/* Price history — c9 r2, 3×2 */}
        <BentoTile cols={3} rows={2} tone="butter-200" aria-labelledby="history-title">
          <h2 id="history-title" className="text-h3">Price history</h2>
          <div className="mt-3 flex flex-1 flex-col">
            <PriceChart points={series} now={now} />
          </div>
          {low90 != null && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Badge variant="low90">90-day low: {formatMoney(low90)}</Badge>
              {bestPrice != null && (
                <span className="text-caption text-cocoa-600">
                  {bestPrice <= low90
                    ? "At its 90-day low"
                    : `Now ${formatMoney(bestPrice - low90)} above its 90-day low`}
                </span>
              )}
            </div>
          )}
        </BentoTile>

        {/* About — c0 r4, 6×1 */}
        <BentoTile cols={6} aria-labelledby="about-title">
          <h2 id="about-title" className="font-sans text-body font-semibold">About this product</h2>
          {product.description && <p className="mt-2 text-small text-cocoa-600">{product.description}</p>}
          <ul className="mt-3 flex flex-wrap gap-2" aria-label="Attributes">
            {[categoryLabel(product.category), variant.size_label, variant.shade && `Shade: ${variant.shade}`]
              .filter((x): x is string => Boolean(x))
              .map((a) => (
                <li key={a} className="rounded-full border border-cocoa-800/10 bg-butter-50 px-3 py-1 text-caption font-medium">
                  {a}
                </li>
              ))}
          </ul>
        </BentoTile>

        {/* You might also like — c6 r4, 6×1 */}
        <BentoTile cols={6} tone="blush-50" aria-labelledby="similar-title">
          <h2 id="similar-title" className="font-sans text-body font-semibold">You might also like</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-3">
            {similar.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/product/${p.slug}`}
                  className="group flex items-center gap-3 rounded-control border border-transparent bg-white p-2 card-lift"
                >
                  <ProductImage
                    src={p.image_url}
                    alt=""
                    className="size-11 shrink-0 rounded-[10px] [&_svg]:size-6"
                    sizes="44px"
                    morph={p.slug}
                  />
                  <span className="min-w-0">
                    <span className="line-clamp-1 text-small font-semibold">{p.name}</span>
                    <span className="text-small text-cocoa-600 tabular-nums">
                      {p.lowest_price != null ? formatMoney(p.lowest_price) : "Out of stock"}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </BentoTile>
      </BentoGrid>

      {/* Mobile sticky buy bar */}
      {best && bestPrice != null && (
        <div
          data-sticky-bar
          className="fixed inset-x-0 bottom-0 z-20 flex items-center gap-3 border-t border-cocoa-800/10 bg-white px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-tile md:hidden"
        >
          <a
            href={`/go/${best.id}`}
            rel="nofollow sponsored noopener"
            target="_blank"
            className={buttonClasses({ fullWidth: true, className: "flex-1" })}
          >
            From {formatMoney(bestPrice)} · Buy
          </a>
          <a
            href="#price-alert"
            aria-label="Set a price alert"
            className="group flex size-12 shrink-0 items-center justify-center rounded-control bg-blush-100 text-cocoa-500"
          >
            <BellIcon size={22} className="origin-top group-hover:animate-wiggle group-active:animate-wiggle" />
          </a>
        </div>
      )}
    </div>
  );
}
