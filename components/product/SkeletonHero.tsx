"use client";

import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { morphFor } from "@/lib/morph-store";
import { ProductImage } from "./ProductImage";

/**
 * The hero photo slot in the product page skeleton. When the shopper got here
 * by clicking a product photo, it shows that photo (so it morphs into place);
 * otherwise a shimmer.
 */
export function SkeletonHero({ className }: { className: string }) {
  // The pathname is request data, so the prerendered skeleton gets the shimmer.
  return (
    <Suspense fallback={<div className={`shimmer rounded-media ${className}`} />}>
      <HeroPhoto className={className} />
    </Suspense>
  );
}

function HeroPhoto({ className }: { className: string }) {
  const slug = usePathname().split("/")[2] ?? "";
  const src = morphFor(slug);
  if (!src) return <div className={`shimmer rounded-media ${className}`} />;
  return <ProductImage src={src} alt="" className={className} sizes="230px" morph={slug} />;
}
