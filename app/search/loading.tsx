import { BentoGrid } from "@/components/bento/BentoGrid";
import { BentoTile } from "@/components/bento/BentoTile";

function Shimmer({ className }: { className: string }) {
  return <div className={`shimmer rounded-media ${className}`} />;
}

export default function SearchLoading() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading results…</span>
      <Shimmer className="mb-5 h-11 w-72" />
      <BentoGrid className="max-md:grid-cols-2 max-md:gap-3">
        {/* Phones: the filters collapse to a one-line toggle, results sit two across. */}
        <BentoTile cols={3} rows={4} className="max-md:col-span-2 max-md:py-4">
          <Shimmer className="h-6 w-24" />
          <Shimmer className="mt-4 h-40 w-full max-md:hidden" />
          <Shimmer className="mt-6 h-6 w-20 max-md:hidden" />
          <Shimmer className="mt-4 h-32 w-full max-md:hidden" />
        </BentoTile>
        {Array.from({ length: 5 }, (_, i) => (
          <BentoTile key={i} cols={3} rows={2} className="max-md:p-3">
            <Shimmer className="h-36 w-full md:h-[180px]" />
            <Shimmer className="mt-3 h-3 w-20" />
            <Shimmer className="mt-2 h-4 w-full max-w-40" />
            <Shimmer className="mt-auto h-6 w-16" />
          </BentoTile>
        ))}
      </BentoGrid>
    </div>
  );
}
