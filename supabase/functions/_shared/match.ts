// Pure text helpers for product matching (spec §5.2). No I/O here.

const ML_PER_FL_OZ = 29.5735;

/** Lowercase, trimmed, single-spaced — must match the SQL in search_products(). */
export function normalizeQuery(q: string) {
  return q.toLowerCase().trim().replace(/\s+/g, " ");
}

export function cleanText(s: string) {
  return s
    .replace(/[®™©]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const SIZE_RE = /(\d+(?:\.\d+)?)\s*(fl\.?\s*oz|fluid\s+ounces?|oz|ounces?|ml|milliliters?|g|grams?|l|liters?)\b\.?/i;

/** First size in a title: "Moisturizing Cream 16 oz" → { label: "16 oz", ml: 473.18 }. */
export function parseSize(title: string): { label: string; ml: number } | null {
  const m = title.match(SIZE_RE);
  if (!m) return null;
  const qty = Number(m[1]);
  if (!Number.isFinite(qty) || qty <= 0) return null;
  const unit = m[2].toLowerCase().replace(/\s+/g, " ");
  let ml: number;
  let label: string;
  if (unit.startsWith("fl") || unit.startsWith("fluid")) {
    ml = qty * ML_PER_FL_OZ;
    label = `${qty} fl oz`;
  } else if (unit.startsWith("oz") || unit.startsWith("ounce")) {
    ml = qty * ML_PER_FL_OZ; // weight oz treated as fl oz: close enough for matching
    label = `${qty} oz`;
  } else if (unit.startsWith("ml") || unit.startsWith("millil")) {
    ml = qty;
    label = `${qty} ml`;
  } else if (unit === "l" || unit.startsWith("liter")) {
    ml = qty * 1000;
    label = `${qty} L`;
  } else {
    ml = qty; // grams ≈ ml for matching
    label = `${qty} g`;
  }
  return { label, ml: Math.round(ml * 100) / 100 };
}

const FILLER = /\b(new|full[- ]size|travel[- ]size|authentic|original|genuine|free shipping|1 count|1 ct|pack of 1)\b/gi;

/** Product name without brand, size, filler words or trailing separators. */
export function productName(title: string, brand: string) {
  let name = cleanText(title);
  if (brand) {
    const b = brand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    name = name.replace(new RegExp(`^${b}[\\s:,-]*`, "i"), "");
  }
  name = name
    .replace(new RegExp(SIZE_RE.source, "gi"), "")
    .replace(FILLER, "")
    .replace(/\(\s*\)|\[\s*\]/g, "")
    .replace(/\s*[,|/–—-]\s*$/g, "")
    .replace(/\s+[,|]\s+/g, ", ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[,|/–—-]+$/, "")
    .trim();
  return (name || cleanText(title)).slice(0, 120);
}

/** Brand fallback when SerpApi doesn't give one: the first word of the title. */
export function guessBrand(title: string) {
  return cleanText(title).split(" ")[0]?.replace(/[^A-Za-z0-9&'.-]/g, "") || "Unknown";
}

/** Matching key: brand + name, lowercase, letters/digits only (spec §5.2 step 2). */
export function normalizedKey(brand: string, name: string) {
  return `${brand} ${name}`
    .toLowerCase()
    .replace(/[®™©]/g, "")
    .replace(FILLER, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

const CATEGORY_RULES: [string, RegExp][] = [
  ["tools", /\b(dryer|straightener|flat iron|curling|curler|wand|airwrap|styler|brush|comb|razor|trimmer|device|led mask|tweezer|sponge|applicator)\b/i],
  ["nails", /\b(nail|polish|manicure|cuticle|gel kit)\b/i],
  ["fragrance", /\b(perfume|eau de|parfum|cologne|fragrance|body mist|hair mist|perfume mist)\b/i],
  ["hair", /\b(shampoo|conditioner|hair|scalp|olaplex|curl cream|dry shampoo|leave-in)\b/i],
  ["makeup", /\b(mascara|lash|blush|lipstick|lip gloss|gloss|luminizer|lip liner|lip oil|lip plump\w*|foundation|concealer|eyeliner|eyeshadow|bronzer|contour|highlighter|primer|setting spray|brow|powder|lip tint|lip stain)\b/i],
  ["body", /\b(body (lotion|wash|cream|butter|oil|scrub)|bum bum|hand cream|deodorant)\b/i],
  ["skincare", /\b(serum|moisturi[sz]er|cream|cleanser|toner|sunscreen|spf|retinol|mask|lip balm|lip sleeping|eye cream|exfoliant|niacinamide|vitamin c|hyaluronic)\b/i],
];

export function guessCategory(text: string) {
  for (const [category, re] of CATEGORY_RULES) if (re.test(text)) return category;
  return "skincare";
}
