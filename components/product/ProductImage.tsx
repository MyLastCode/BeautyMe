import Image from "next/image";
import { BottleIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

/** Product photo, or a soft placeholder silhouette while we have no image. */
export function ProductImage({
  src,
  alt,
  tone = "butter",
  className,
  sizes = "240px",
}: {
  src: string | null;
  alt: string;
  tone?: "butter" | "blush";
  className?: string;
  sizes?: string;
}) {
  return (
    <div
      className={cn(
        "relative flex items-center justify-center overflow-hidden rounded-media",
        tone === "butter" ? "bg-butter-100" : "bg-blush-100",
        className,
      )}
    >
      {src ? (
        <Image src={src} alt={alt} fill sizes={sizes} className="object-contain p-3" />
      ) : (
        <>
          <BottleIcon size={56} className="text-cocoa-400/60" />
          <span className="sr-only">{alt}</span>
        </>
      )}
    </div>
  );
}
