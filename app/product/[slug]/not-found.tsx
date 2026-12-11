import { BentoTile } from "@/components/bento/BentoTile";
import { SearchBar } from "@/components/ui/SearchBar";

export default function ProductNotFound() {
  return (
    <div className="mx-auto max-w-2xl">
      <BentoTile cols={12} tone="butter-100" padding="promo" aria-labelledby="nf-title">
        <h1 id="nf-title" className="text-h2">We couldn’t find that product</h1>
        <p className="mt-2 text-body text-cocoa-600">It may have been removed. Try searching for it instead.</p>
        <SearchBar size="lg" id="nf-search" className="mt-6" />
      </BentoTile>
    </div>
  );
}
