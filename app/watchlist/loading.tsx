import { BentoGrid } from "@/components/bento/BentoGrid";
import { BentoTile } from "@/components/bento/BentoTile";

function Shimmer({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-media bg-butter-100 ${className}`} />;
}

export default function WatchlistLoading() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading your watchlist…</span>
      <BentoGrid>
        <BentoTile cols={12}>
          <Shimmer className="h-10 w-64" />
          <Shimmer className="mt-3 h-5 w-48" />
        </BentoTile>
        {Array.from({ length: 4 }, (_, i) => (
          <BentoTile key={i} cols={3}>
            <div className="flex gap-3">
              <Shimmer className="size-14" />
              <div className="flex-1">
                <Shimmer className="h-3 w-16" />
                <Shimmer className="mt-2 h-4 w-full" />
              </div>
            </div>
            <Shimmer className="mt-auto h-4 w-32" />
          </BentoTile>
        ))}
      </BentoGrid>
    </div>
  );
}
