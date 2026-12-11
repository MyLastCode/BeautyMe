import Image from "next/image";
import { ViewTransition } from "react";
import { BottleIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

/** Our consistent version of a product photo: trimmed, centred on a white square (app/api/img). */
export function productPhotoUrl(src: string) {
  return `/api/img?u=${encodeURIComponent(src)}`;
}

/**
 * Product photo on white, every one the same square framing; or a soft tinted
 * placeholder silhouette while we have no photo.
 */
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
        src ? "bg-white ring-1 ring-inset ring-cocoa-800/5" : tone === "butter" ? "bg-butter-100" : "bg-blush-100",
        className,
      )}
    >
      {src ? (
        <Image
          src={productPhotoUrl(src)}
          alt={alt}
          fill
          sizes={sizes}
          unoptimized // already sized and compressed by /api/img
          className="object-contain transition-transform duration-500 ease-out group-hover:scale-[1.06]"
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
