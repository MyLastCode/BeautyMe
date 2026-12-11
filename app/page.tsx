import Link from "next/link";
import { BentoGrid } from "@/components/bento/BentoGrid";
import { BentoTile } from "@/components/bento/BentoTile";
import { ProductCard } from "@/components/product/ProductCard";
import { ButtonLink } from "@/components/ui/Button";
import { ChipLink } from "@/components/ui/Chip";
import { ArrowRightIcon, BellIcon } from "@/components/ui/icons";
import { CountUp } from "@/components/ui/CountUp";
import { SearchBar } from "@/components/ui/SearchBar";
import { cn } from "@/lib/cn";
import { getCategoryCounts, getDeals, getRetailers, getWeeklySavings } from "@/lib/data/catalog";
import { initials } from "@/lib/format";
import { popularSearches, trendingSearches } from "@/lib/site";

const steps = [
  { title: "Search", text: "Find any product, brand or tool." },
  { title: "Compare", text: "See every store's price side by side." },
  { title: "Get alerts", text: "We'll tell you when it drops." },
];

function searchHref(q: string) {
  return `/search?q=${encodeURIComponent(q)}`;
}

const HOME_CATEGORIES = ["skincare", "makeup", "hair", "tools", "fragrance", "nails"];

export default async function HomePage() {
  const [deals, retailers, counts, savings] = await Promise.all([
    getDeals(4),
    getRetailers(),
    getCategoryCounts(),
    getWeeklySavings(),
  ]);
  const categoryCounts = counts.filter((c) => HOME_CATEGORIES.includes(c.category));
  const shownRetailers = retailers.slice(0, 5);
  const extraRetailers = retailers.length - shownRetailers.length;

  return (
    <BentoGrid>
      {/* Hero search — c0 r0, 8×2 */}
      <BentoTile cols={8} rows={2} tone="butter-100" padding="hero" aria-labelledby="hero-title" className="justify-center">
        <h1 id="hero-title" className="text-h2 md:text-h1">
          Find your favorites for less
        </h1>
        <p className="mt-2 max-w-xl text-body-l text-cocoa-600">
          We compare beauty prices across top stores, so you never overpay.
        </p>
        <SearchBar size="lg" id="hero-search" className="mt-6 max-w-[640px]" />
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-small font-medium text-cocoa-600">Popular:</span>
          {popularSearches.map((q) => (
            <ChipLink key={q} href={searchHref(q)}>
              {q}
            </ChipLink>
          ))}
        </div>
      </BentoTile>

      {/* Price alert promo — c8 r0, 4×2 */}
      <BentoTile cols={4} rows={2} tone="blush-100" padding="promo" aria-labelledby="promo-title" className="group">
        <span className="flex size-12 items-center justify-center rounded-full bg-white text-cocoa-500">
          <BellIcon size={24} className="origin-top group-hover:animate-wiggle" />
        </span>
        <h2 id="promo-title" className="mt-5 text-h3">
          Never miss a price drop
        </h2>
        <p className="mt-2 text-body text-cocoa-600">
          Pick a target price and we&apos;ll email or text you the moment any store goes below it.
        </p>
        <ButtonLink href="/watchlist" className="mt-6 self-start xl:mt-auto">
          Start a watchlist
        </ButtonLink>
      </BentoTile>

      {/* Today's best deals — c0 r2, 9×2 */}
      <BentoTile cols={9} rows={2} aria-labelledby="deals-title">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="deals-title" className="text-h3">
            Today&apos;s best deals
          </h2>
          <Link
            href="/search?sort=deals"
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-small font-semibold text-cocoa-500 hover:text-cocoa-600"
          >
            See all<span className="max-sm:sr-only"> deals</span> <ArrowRightIcon size={16} />
          </Link>
        </div>
        <div className="mt-4 grid flex-1 grid-cols-2 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {deals.map((p, i) => (
            <ProductCard
              key={p.id}
              product={p}
              tone={i % 2 ? "blush" : "butter"}
              imageClassName="h-28 xl:h-[118px]"
            />
          ))}
        </div>
      </BentoTile>

      {/* Stores we compare — c9 r2, 3×1 */}
      <BentoTile cols={3} tone="butter-200" aria-labelledby="stores-title">
        <h2 id="stores-title" className="font-sans text-body font-semibold">
          Stores we compare
        </h2>
        <ul className="mt-3 flex -space-x-2" aria-label="Some of the stores we compare">
          {shownRetailers.map((r) => (
            <li
              key={r.id}
              title={r.name}
              className="flex size-10 items-center justify-center rounded-full border-2 border-butter-200 bg-white text-caption font-semibold text-cocoa-600"
            >
              <span aria-hidden>{initials(r.name)}</span>
              <span className="sr-only">{r.name}</span>
            </li>
          ))}
          {extraRetailers > 0 && (
            <li className="flex size-10 items-center justify-center rounded-full border-2 border-butter-200 bg-cocoa-500 text-caption font-semibold text-white">
              +{extraRetailers}
            </li>
          )}
        </ul>
        <p className="mt-auto text-small text-cocoa-600">
          {retailers.length} stores, checked every 6 hours
        </p>
      </BentoTile>

      {/* Savings stat — c9 r3, 3×1 */}
      <BentoTile cols={3} tone="blush-200" aria-labelledby="savings-title">
        <h2 id="savings-title" className="font-sans text-body font-semibold">
          Saved by shoppers this week
        </h2>
        {savings > 0 ? (
          <>
            <CountUp value={savings} className="mt-auto block text-price-l font-semibold tabular-nums" />
            <p className="text-small text-cocoa-600">in price drops our alerts caught</p>
          </>
        ) : (
          <>
            <p className="mt-auto text-h3">Your first drop is next</p>
            <p className="text-small text-cocoa-600">Set an alert and we&apos;ll count what you save</p>
          </>
        )}
      </BentoTile>

      {/* Shop by category — c0 r4, 6×2 */}
      <BentoTile cols={6} rows={2} id="categories" aria-labelledby="categories-title">
        <h2 id="categories-title" className="text-h3">
          Shop by category
        </h2>
        <ul className="mt-4 grid flex-1 grid-cols-2 gap-3 sm:grid-cols-3">
          {categoryCounts.map((c, i) => (
            <li key={c.category} className="contents">
              <Link
                href={`/search?category=${c.category}`}
                className={cn(
                  "flex min-h-24 flex-col justify-end rounded-media p-4 card-lift",
                  i % 2 ? "bg-blush-100 hover:bg-blush-200" : "bg-butter-100 hover:bg-butter-200",
                )}
              >
                <span className="font-display text-price-m font-semibold">{c.label}</span>
                <span className="text-small text-cocoa-600">
                  {c.count.toLocaleString("en-US")} {c.count === 1 ? "product" : "products"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </BentoTile>

      {/* Trending searches — c6 r4, 6×1 */}
      <BentoTile cols={6} tone="blush-50" aria-labelledby="trending-title">
        <h2 id="trending-title" className="font-sans text-body font-semibold">
          Trending searches
        </h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {trendingSearches.map((q) => (
            <li key={q}>
              <ChipLink href={searchHref(q)}>{q}</ChipLink>
            </li>
          ))}
        </ul>
      </BentoTile>

      {/* How it works — c6 r5, 6×1 */}
      <BentoTile cols={6} tone="butter-100" aria-labelledby="how-title">
        <h2 id="how-title" className="font-sans text-body font-semibold">
          How it works
        </h2>
        <ol className="mt-4 grid flex-1 gap-4 sm:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <span
                aria-hidden
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-cocoa-500 text-small font-semibold text-white"
              >
                {i + 1}
              </span>
              <div>
                <p className="text-body font-semibold">{s.title}</p>
                <p className="text-small text-cocoa-600">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </BentoTile>
    </BentoGrid>
  );
}
