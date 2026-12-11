// Milestone 1 only: static data shaped like the Supabase views so the swap in
// Milestone 3 is a drop-in. Delete this file once real data is wired up.

export type Category =
  | "skincare"
  | "makeup"
  | "hair"
  | "tools"
  | "fragrance"
  | "nails"
  | "body";

/** Mirrors a row of `v_product_summary`. */
export interface ProductSummary {
  id: string;
  slug: string;
  brand: string;
  name: string;
  category: Category;
  image_url: string | null;
  lowest_price: number;
  retailer_count: number;
  highest_list_price: number | null;
}

export interface Retailer {
  id: string;
  name: string;
  domain: string;
}

export const products: ProductSummary[] = [
  {
    id: "p1",
    slug: "laneige-lip-sleeping-mask",
    brand: "Laneige",
    name: "Lip Sleeping Mask — Berry",
    category: "skincare",
    image_url: null,
    lowest_price: 18,
    retailer_count: 7,
    highest_list_price: 24,
  },
  {
    id: "p2",
    slug: "dyson-airwrap-multi-styler",
    brand: "Dyson",
    name: "Airwrap Multi-Styler Complete Long",
    category: "tools",
    image_url: null,
    lowest_price: 479.99,
    retailer_count: 5,
    highest_list_price: 599.99,
  },
  {
    id: "p3",
    slug: "olaplex-no-3-hair-perfector",
    brand: "Olaplex",
    name: "No.3 Hair Perfector",
    category: "hair",
    image_url: null,
    lowest_price: 22.4,
    retailer_count: 9,
    highest_list_price: 30,
  },
  {
    id: "p4",
    slug: "rare-beauty-soft-pinch-liquid-blush",
    brand: "Rare Beauty",
    name: "Soft Pinch Liquid Blush",
    category: "makeup",
    image_url: null,
    lowest_price: 19.2,
    retailer_count: 3,
    highest_list_price: 23,
  },
  {
    id: "p5",
    slug: "cerave-moisturizing-cream",
    brand: "CeraVe",
    name: "Moisturizing Cream, 16 oz",
    category: "skincare",
    image_url: null,
    lowest_price: 14.97,
    retailer_count: 11,
    highest_list_price: 19.99,
  },
  {
    id: "p6",
    slug: "sol-de-janeiro-cheirosa-62",
    brand: "Sol de Janeiro",
    name: "Cheirosa 62 Perfume Mist",
    category: "fragrance",
    image_url: null,
    lowest_price: 28.8,
    retailer_count: 6,
    highest_list_price: 38,
  },
  {
    id: "p7",
    slug: "olive-june-nail-polish",
    brand: "Olive & June",
    name: "Nail Polish — Poppy",
    category: "nails",
    image_url: null,
    lowest_price: 8.5,
    retailer_count: 4,
    highest_list_price: 10,
  },
  {
    id: "p8",
    slug: "the-ordinary-niacinamide",
    brand: "The Ordinary",
    name: "Niacinamide 10% + Zinc 1%",
    category: "skincare",
    image_url: null,
    lowest_price: 6,
    retailer_count: 8,
    highest_list_price: null,
  },
];

export const retailers: Retailer[] = [
  { id: "r1", name: "Ulta Beauty", domain: "ulta.com" },
  { id: "r2", name: "Sephora", domain: "sephora.com" },
  { id: "r3", name: "Amazon", domain: "amazon.com" },
  { id: "r4", name: "Target", domain: "target.com" },
  { id: "r5", name: "Walmart", domain: "walmart.com" },
  { id: "r6", name: "Nordstrom", domain: "nordstrom.com" },
  { id: "r7", name: "Macy's", domain: "macys.com" },
  { id: "r8", name: "Dermstore", domain: "dermstore.com" },
  { id: "r9", name: "Kohl's", domain: "kohls.com" },
  { id: "r10", name: "CVS", domain: "cvs.com" },
  { id: "r11", name: "Walgreens", domain: "walgreens.com" },
  { id: "r12", name: "Bluemercury", domain: "bluemercury.com" },
];

export const categoryCounts: { category: Category; label: string; count: number }[] = [
  { category: "skincare", label: "Skincare", count: 1240 },
  { category: "makeup", label: "Makeup", count: 980 },
  { category: "hair", label: "Hair", count: 612 },
  { category: "tools", label: "Tools", count: 248 },
  { category: "fragrance", label: "Fragrance", count: 391 },
  { category: "nails", label: "Nails", count: 177 },
];

export const popularSearches = [
  "Lip sleeping mask",
  "Airwrap",
  "Olaplex No.3",
  "Liquid blush",
];

export const trendingSearches = [
  "Retinol serum",
  "Vitamin C",
  "Curling wand",
  "Lip oil",
  "Sunscreen SPF 50",
  "Dry shampoo",
  "Setting spray",
  "Body mist",
];

/** Placeholder until `alert_notifications` has real data. */
export const savedThisWeek = 1284;

/** Products with the biggest gap between list price and lowest price. */
export function todaysDeals(limit = 4) {
  return products
    .filter((p) => p.highest_list_price && p.highest_list_price > p.lowest_price)
    .sort(
      (a, b) =>
        (b.highest_list_price! - b.lowest_price) / b.highest_list_price! -
        (a.highest_list_price! - a.lowest_price) / a.highest_list_price!,
    )
    .slice(0, limit);
}
