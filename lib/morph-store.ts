/**
 * Client-only memory of the product photo a shopper just clicked, so the
 * product page's loading skeleton can show that same photo and the photo can
 * morph card → skeleton → page instead of blinking out.
 */
let last: { slug: string; src: string } | null = null;

export function rememberMorph(slug: string, src: string) {
  last = { slug, src };
}

export function morphFor(slug: string) {
  return last?.slug === slug ? last.src : null;
}
