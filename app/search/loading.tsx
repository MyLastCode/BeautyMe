import { BentoGrid } from "@/components/bento/BentoGrid";
import { BentoTile } from "@/components/bento/BentoTile";

function Shimmer({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-media bg-butter-100 ${className}`} />;
}

export default function SearchLoading() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading results…</span>
      <Shimmer className="mb-5 h-11 w-72" />
      <BentoGrid>
        <BentoTile cols={3} rows={4}>
          <Shimmer className="h-6 w-24" />
          <Shimmer className="mt-4 h-40 w-full" />
          <Shimmer className="mt-6 h-6 w-20" />
          <Shimmer className="mt-4 h-32 w-full" />
        </BentoTile>
        {Array.from({ length: 5 }, (_, i) => (
          <BentoTile key={i} cols={3} rows={2}>
            <Shimmer className="h-[180px] w-full" />
            <Shimmer className="mt-3 h-3 w-20" />
            <Shimmer className="mt-2 h-4 w-40" />
            <Shimmer className="mt-auto h-6 w-16" />
          </BentoTile>
        ))}
      </BentoGrid>
    </div>
  );
}
