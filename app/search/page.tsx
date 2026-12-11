import type { Metadata } from "next";
import Link from "next/link";
import { BentoGrid } from "@/components/bento/BentoGrid";
import { BentoTile } from "@/components/bento/BentoTile";
import { CardPrice, storeCountLabel } from "@/components/product/CardPrice";
import { ProductImage } from "@/components/product/ProductImage";
import { MoreStores } from "@/components/search/MoreStores";
import { SearchFilters, type FilterState } from "@/components/search/SearchFilters";
import { Badge } from "@/components/ui/Badge";
import { ChipLink } from "@/components/ui/Chip";
import { SetAlertModal } from "@/components/alerts/SetAlertModal";
import { getSessionUser } from "@/lib/auth";
import { SearchBar } from "@/components/ui/SearchBar";
import { getBrands, searchCatalog, type SortKey } from "@/lib/data/catalog";
import { discountPercent } from "@/lib/format";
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
  const [results, brands, user] = await Promise.all([
    searchCatalog({ ...f, categories: f.categories.filter(isCategory) }),
    getBrands(),
    getSessionUser(),
  ]);
  const viewer: Viewer = { signedIn: Boolean(user), email: user?.email ?? null, returnTo: searchHref(sp) };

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
        {/* Phones: one row that scrolls sideways, running to the screen edges. */}
        <nav
          aria-label="Sort results"
          className="-mx-5 flex w-[calc(100%+40px)] items-center gap-2 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:w-auto md:flex-wrap md:px-0"
        >
          <span className="shrink-0 text-small text-cocoa-600">Sort:</span>
          {SORTS.map((s) => (
            <ChipLink key={s.key} href={sortHref(s.key)} selected={s.key === f.sort} replace scroll={false} className="shrink-0">
              {s.label}
            </ChipLink>
          ))}
        </nav>
      </div>

      {/* Phones: results two across (filters and promos span both) so a list scans quickly. */}
      <BentoGrid className="max-md:grid-flow-dense max-md:grid-cols-2 max-md:gap-3">
        <BentoTile cols={3} rows={4} aria-label="Filters" className="max-md:col-span-2 max-md:py-4">
          <SearchFilters state={f} brands={brands} />
        </BentoTile>

        {results.length === 0 ? (
          <BentoTile cols={6} rows={2} tone="butter-100" padding="promo" aria-labelledby="empty-title" className="max-md:col-span-2">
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
          firstBatch.map((p, i) => <ResultTile key={p.id} product={p} viewer={viewer} tone={i % 2 ? "blush" : "butter"} />)
        )}

        <MoreStoresTile query={f.q} few={results.length < 3} />

        {rest.map((p, i) => (
          <ResultTile key={p.id} product={p} viewer={viewer} tone={i % 2 ? "butter" : "blush"} />
        ))}
      </BentoGrid>
    </>
  );
}

type Viewer = { signedIn: boolean; email: string | null; returnTo: string };

/** Current search URL, so signing in from a bell comes back here. */
function searchHref(sp: Record<string, string | string[] | undefined>) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) for (const one of [v].flat()) if (one != null) qs.append(k, one);
  const s = qs.toString();
  return s ? `/search?${s}` : "/search";
}

function ResultTile({ product, viewer, tone }: { product: ProductSummary; viewer: Viewer; tone: "butter" | "blush" }) {
  const pct =
    product.lowest_price != null ? discountPercent(product.lowest_price, product.best_list_price) : null;
  const href = `/product/${product.slug}`;

  return (
    <BentoTile cols={3} rows={2} as="article" className="group card-lift max-md:p-3">
      <Link href={href} className="flex flex-1 flex-col after:absolute after:inset-0 after:content-['']">
        <div className="relative">
          <ProductImage
            src={product.image_url}
            alt={`${product.brand} ${product.name}`}
            tone={tone}
            className="h-36 md:h-[180px]"
            morph={product.slug}
            sizes="(min-width: 1280px) 240px, 45vw"
          />
          {pct && (
            <Badge variant="discount" className="absolute left-2 top-2">
              {pct}% off
            </Badge>
          )}
        </div>
        <CardPrice product={product} className="mt-3" />
        <h2 className="mt-1 line-clamp-2 font-sans text-small text-cocoa-800 group-hover:text-cocoa-600 md:text-body">
          <span className="font-semibold">{product.brand}</span> {product.name}
        </h2>
        <p className="mt-auto pt-2 text-caption font-medium text-cocoa-600 md:text-small">{storeCountLabel(product)}</p>
      </Link>
      {/* An alert needs a current price to compare against, so unpriced products get none yet. */}
      {product.is_priced && (
        <div className="absolute right-5 top-5 z-10 rounded-full shadow-tile md:right-8 md:top-8">
          <SetAlertModal
            productId={product.id}
            product={{ brand: product.brand, name: product.name, imageUrl: product.image_url }}
            currentPrice={product.lowest_price}
            signedIn={viewer.signedIn}
            email={viewer.email}
            returnTo={viewer.returnTo}
          />
        </div>
      )}
    </BentoTile>
  );
}

function MoreStoresTile({ query, few }: { query: string; few: boolean }) {
  return (
    <BentoTile cols={3} rows={2} tone="blush-100" padding="promo" aria-labelledby="more-stores-title" className="max-md:col-span-2">
      <h2 id="more-stores-title" className="text-h3">
        Can’t find it?
      </h2>
      {/* key: restart the live lookup when the query changes */}
      <MoreStores key={query} query={query} few={few} />
    </BentoTile>
  );
}
