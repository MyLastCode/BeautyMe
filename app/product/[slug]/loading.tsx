import { BentoGrid } from "@/components/bento/BentoGrid";
import { BentoTile } from "@/components/bento/BentoTile";
import { SkeletonHero } from "@/components/product/SkeletonHero";

function Shimmer({ className }: { className: string }) {
  return <div className={`shimmer rounded-media ${className}`} />;
}

export default function ProductLoading() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading product…</span>
      <Shimmer className="mb-4 h-5 w-56" />
      <BentoGrid>
        <BentoTile cols={6} rows={2} className="gap-6 sm:flex-row">
          <SkeletonHero className="h-56 w-full shrink-0 sm:h-auto sm:min-h-[260px] sm:w-[230px]" />
          <div className="flex-1">
            <Shimmer className="h-3 w-24" />
            <Shimmer className="mt-3 h-10 w-full" />
            <Shimmer className="mt-6 h-8 w-48" />
          </div>
        </BentoTile>
        <BentoTile cols={3} rows={2} tone="butter-100">
          <Shimmer className="h-6 w-28 bg-white/70" />
          <Shimmer className="mt-4 h-10 w-32 bg-white/70" />
          <Shimmer className="mt-auto h-12 w-full bg-white/70" />
        </BentoTile>
        <BentoTile cols={3} rows={2} tone="blush-200">
          <Shimmer className="h-8 w-40 bg-white/60" />
          <Shimmer className="mt-auto h-12 w-full bg-white/60" />
        </BentoTile>
        <BentoTile cols={9} rows={2}>
          <Shimmer className="h-7 w-52" />
          {Array.from({ length: 4 }, (_, i) => (
            <Shimmer key={i} className="mt-3 h-12 w-full" />
          ))}
        </BentoTile>
        <BentoTile cols={3} rows={2} tone="butter-200">
          <Shimmer className="h-7 w-36 bg-white/60" />
          <Shimmer className="mt-4 h-full w-full bg-white/60" />
        </BentoTile>
      </BentoGrid>
    </div>
  );
}
