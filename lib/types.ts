import type { Database } from "@/lib/database.types";

export const CATEGORIES = [
  { value: "skincare", label: "Skincare" },
  { value: "makeup", label: "Makeup" },
  { value: "hair", label: "Hair" },
  { value: "tools", label: "Tools" },
  { value: "fragrance", label: "Fragrance" },
  { value: "nails", label: "Nails" },
  { value: "body", label: "Body" },
] as const;

export type Category = (typeof CATEGORIES)[number]["value"];

export function categoryLabel(value: string) {
  return CATEGORIES.find((c) => c.value === value)?.label ?? value;
}

export function isCategory(value: string): value is Category {
  return CATEGORIES.some((c) => c.value === value);
}

type SummaryRow = Database["public"]["Views"]["v_product_summary"]["Row"];

/** A row of `v_product_summary` with its non-null columns made non-null. */
export interface ProductSummary {
  id: string;
  slug: string;
  brand: string;
  name: string;
  category: string;
  image_url: string | null;
  /** Lowest in-stock price, or null when no store has it in stock. */
  lowest_price: number | null;
  retailer_count: number;
  highest_list_price: number | null;
  /** List price of the same listing that holds lowest_price (like-for-like discount). */
  best_list_price: number | null;
  /** False for catalog products whose prices have never been looked up. */
  is_priced: boolean;
  /** When a price lookup ran but found no store (only for unpriced products). */
  price_lookup_failed_at: string | null;
}

export function toSummary(row: SummaryRow): ProductSummary {
  return {
    id: row.id!,
    slug: row.slug!,
    brand: row.brand!,
    name: row.name!,
    category: row.category!,
    image_url: row.image_url,
    lowest_price: row.lowest_price,
    retailer_count: row.retailer_count ?? 0,
    highest_list_price: row.highest_list_price,
    best_list_price: row.best_list_price,
    is_priced: row.is_priced ?? true,
    price_lookup_failed_at: row.price_lookup_failed_at,
  };
}
