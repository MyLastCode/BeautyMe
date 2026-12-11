import type { Metadata } from "next";
import Link from "next/link";
import { BentoGrid } from "@/components/bento/BentoGrid";
import { BentoTile } from "@/components/bento/BentoTile";
import { ProductImage } from "@/components/product/ProductImage";
import { SearchFilters, type FilterState } from "@/components/search/SearchFilters";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ChipLink } from "@/components/ui/Chip";
import { BellIcon } from "@/components/ui/icons";
import { SearchBar } from "@/components/ui/SearchBar";
import { getBrands, searchCatalog, type SortKey } from "@/lib/data/catalog";
import { discountPercent, formatMoney } from "@/lib/format";
import { popularSearches } from "@/lib/site";
import { categoryLabel, isCategory, type ProductSummary } from "@/lib/types";

type Params = Record<string, string | string[] | undefined>;

const SORTS: { key: SortKey; label: string }[] = [
  { key: "relevance", label: "Best match" },
  { key: "price", label: "Lowest price" },
  { key: "discount", label: "Biggest discount" },
];

function list(v: string | string[] | undefined) {
  return (Array.isArray(v) ? v : v ? [v] : []).map((s) => s.trim()).filter(Boolean);
}

function num(v: string | string[] | undefined) {
  const s = Array.isArray(v) ? v[0] : v;
  const n = s ? Number(s) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function parse(sp: Params): FilterState & { sort: SortKey } {
  const q = (list(sp.q)[0] ?? "").slice(0, 100);
  const sortParam = list(sp.sort)[0];
  // "deals" is the Home page's "See all deals" link.
  const sort: SortKey =
    sortParam === "deals" ? "discount" : SORTS.some((s) => s.key === sortParam) ? (sortParam as SortKey) : "relevance";
  return {
    q,
    sort,
    categories: list(sp.category).filter(isCategory),
    brands: list(sp.brand).slice(0, 20),
    min: num(sp.min),
    max: num(sp.max),
    inStock: list(sp.instock)[0] === "1",
    onSale: list(sp.sale)[0] === "1" || sortParam === "deals",
  };
}

export async function generateMetadata({ searchParams }: PageProps<"/search">): Promise<Metadata> {
  const f = parse(await searchParams);
  if (f.q) return { title: `“${f.q}” prices` };
  if (f.categories.length === 1) return { title: `${categoryLabel(f.categories[0])} prices` };
  return { title: "Search" };
}

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const sp = await searchParams;
  const f = parse(sp);
  const [results, brands] = await Promise.all([
    searchCatalog({ ...f, categories: f.categories.filter(isCategory) }),
    getBrands(),
  ]);

  const heading = f.q
    ? `${results.length} ${results.length === 1 ? "result" : "results"} for “${f.q}”`
    : f.categories.length === 1
      ? categoryLabel(f.categories[0])
      : f.onSale && !f.categories.length
        ? "Today’s deals"
        : "All products";

  const sortHref = (key: SortKey) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) {
      if (k === "sort") continue;
      for (const item of list(v)) p.append(k, item);
    }
    if (key !== "relevance") p.set("sort", key);
    return `/search?${p}`;
  };

  // Results fill c3/c6/c9; the promo takes the 6th slot (or follows short lists).
  const firstBatch = results.slice(0, 5);
  const rest = results.slice(5);

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-h3 md:text-h2">{heading}</h1>
          {!f.q && results.length > 0 && (
            <p className="mt-1 text-small text-cocoa-600">
              {results.length} {results.length === 1 ? "product" : "products"}
            </p>
          )}
        </div>
        <nav aria-label="Sort results" className="flex flex-wrap items-center gap-2">
          <span className="text-small text-cocoa-600">Sort:</span>
          {SORTS.map((s) => (
            <ChipLink key={s.key} href={sortHref(s.key)} selected={s.key === f.sort} replace scroll={false}>
              {s.label}
            </ChipLink>
          ))}
        </nav>
      </div>

      <BentoGrid>
        <BentoTile cols={3} rows={4} aria-label="Filters" className="max-md:py-4">
          <SearchFilters state={f} brands={brands} />
        </BentoTile>

        {results.length === 0 ? (
          <BentoTile cols={6} rows={2} tone="butter-100" padding="promo" aria-labelledby="empty-title">
            <h2 id="empty-title" className="text-h3">
              {f.q ? <>No matches for “{f.q}”</> : "No products match these filters"}
            </h2>
            <p className="mt-2 text-body text-cocoa-600">
              Try a shorter search, check the spelling, or clear a filter.
            </p>
            <SearchBar size="lg" id="empty-search" defaultValue={f.q} className="mt-5" />
            <div className="mt-4 flex flex-wrap gap-2">
              {popularSearches.map((q) => (
                <ChipLink key={q} href={`/search?q=${encodeURIComponent(q)}`}>
                  {q}
                </ChipLink>
              ))}
            </div>
          </BentoTile>
        ) : (
          firstBatch.map((p, i) => <ResultTile key={p.id} product={p} tone={i % 2 ? "blush" : "butter"} />)
        )}

        <MoreStoresTile query={f.q} />

        {rest.map((p, i) => (
          <ResultTile key={p.id} product={p} tone={i % 2 ? "butter" : "blush"} />
        ))}
      </BentoGrid>
    </>
  );
}

function ResultTile({ product, tone }: { product: ProductSummary; tone: "butter" | "blush" }) {
  const pct =
    product.lowest_price != null ? discountPercent(product.lowest_price, product.best_list_price) : null;
  const href = `/product/${product.slug}`;

  return (
    <BentoTile cols={3} rows={2} as="article" className="group">
      <Link href={href} className="flex flex-1 flex-col after:absolute after:inset-0 after:content-['']">
        <div className="relative">
          <ProductImage
            src={product.image_url}
            alt={`${product.brand} ${product.name}`}
            tone={tone}
            className="h-[180px]"
            sizes="(min-width: 1280px) 240px, (min-width: 768px) 45vw, 90vw"
          />
          {pct && (
            <Badge variant="discount" className="absolute left-2 top-2">
              {pct}% off
            </Badge>
          )}
        </div>
        <p className="mt-3 text-caption font-medium uppercase tracking-wider text-cocoa-400">{product.brand}</p>
        <h2 className="mt-0.5 line-clamp-2 font-sans text-body font-semibold group-hover:text-cocoa-600">
          {product.name}
        </h2>
        <p className="mt-auto flex items-baseline gap-2 pt-2">
          <span className="text-price-m font-semibold tabular-nums">
            {product.lowest_price != null ? formatMoney(product.lowest_price) : "Out of stock"}
          </span>
          {product.lowest_price != null && (
            <span className="text-small text-cocoa-600">
              Lowest of {product.retailer_count} {product.retailer_count === 1 ? "store" : "stores"}
            </span>
          )}
        </p>
      </Link>
      <Link
        href={`${href}#price-alert`}
        aria-label={`Set a price alert for ${product.brand} ${product.name}`}
        className="absolute right-8 top-8 z-10 flex size-10 items-center justify-center rounded-full bg-white text-cocoa-500 shadow-tile hover:bg-blush-50"
      >
        <BellIcon size={20} />
      </Link>
    </BentoTile>
  );
}

function MoreStoresTile({ query }: { query: string }) {
  return (
    <BentoTile cols={3} rows={2} tone="blush-100" padding="promo" aria-labelledby="more-stores-title">
      <h2 id="more-stores-title" className="text-h3">
        Can’t find it?
      </h2>
      <p className="mt-2 text-body text-cocoa-600">
        {query
          ? `We can check more stores for “${query}” and add what we find.`
          : "We can check more stores and add what we find."}
      </p>
      <div className="mt-auto">
        {/* Wired to the search-and-ingest Edge Function in Milestone 4. */}
        <Button variant="primary" disabled fullWidth>
          Search more stores
        </Button>
        <p className="mt-1.5 text-center text-caption text-cocoa-600">Coming soon</p>
      </div>
    </BentoTile>
  );
}
