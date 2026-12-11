import Image from "next/image";
import { ViewTransition } from "react";
import { BottleIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

/** Hosts listed in next.config images.remotePatterns; other hosts load unoptimized. */
function isOptimizable(src: string) {
  try {
    const { hostname } = new URL(src);
    return hostname.endsWith(".gstatic.com") || hostname === "serpapi.com";
  } catch {
    return false;
  }
}

/** Product photo, or a soft placeholder silhouette while we have no image. */
export function ProductImage({
  src,
  alt,
  tone = "butter",
  className,
  sizes = "240px",
  morph,
}: {
  src: string | null;
  alt: string;
  tone?: "butter" | "blush";
  className?: string;
  sizes?: string;
  /** Product slug: the photo morphs between pages that show the same product. Unique per page. */
  morph?: string;
}) {
  const box = (
    <div
      data-morph-src={morph && src ? src : undefined}
      className={cn(
        "relative flex items-center justify-center overflow-hidden rounded-media",
        tone === "butter" ? "bg-butter-100" : "bg-blush-100",
        className,
      )}
    >
      {src ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          unoptimized={!isOptimizable(src)}
          className="object-contain p-3 transition-transform duration-500 ease-out group-hover:scale-[1.06]"
        />
      ) : (
        <>
          <BottleIcon
            size={56}
            className="text-cocoa-400/60 transition-transform duration-500 ease-out group-hover:-rotate-6 group-hover:scale-110"
          />
          <span className="sr-only">{alt}</span>
        </>
      )}
    </div>
  );
  if (!morph) return box;
  return (
    <ViewTransition name={`product-${morph}`} share="morph" default="none">
      {box}
    </ViewTransition>
  );
}
