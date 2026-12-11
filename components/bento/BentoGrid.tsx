"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Bento layout (CLAUDE.md §5.2).
 * - < 768px: one column, tiles at their natural height, in DOM order.
 * - 768–1279px: 6 columns; rows grow if content needs it.
 * - ≥ 1280px: 12 columns, 20px gap, fixed 180px row unit.
 *
 * Tiles in view rise in on load (bento-enter); tiles below the fold wait and
 * rise in as they scroll into view. Without JavaScript every tile just shows.
 */
export function BentoGrid({
  children,
  className,
  as: Tag = "div",
  fluidRows = false,
  compact = false,
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "section" | "main";
  /** Let desktop rows grow past 180px, for tiles whose content length varies. */
  fluidRows?: boolean;
  /** Rows size to their content at every width (pages not laid out on the 180px grid). */
  compact?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const grid = ref.current;
    if (!grid || !("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const below = Array.from(grid.children).filter(
      (tile): tile is HTMLElement => tile instanceof HTMLElement && tile.getBoundingClientRect().top > window.innerHeight,
    );
    if (below.length === 0) return;

    const io = new IntersectionObserver(
      (entries) => {
        let order = 0;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const tile = entry.target as HTMLElement;
          tile.style.animationDelay = `${order++ * 70}ms`; // tiles arriving together still stagger
          tile.dataset.reveal = "shown";
          io.unobserve(tile);
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    for (const tile of below) {
      tile.dataset.reveal = "pending";
      io.observe(tile);
    }
    return () => io.disconnect();
  }, []);

  return (
    <Tag
      ref={ref as never}
      className={cn(
        "grid grid-cols-1 gap-4 bento-enter",
        "md:grid-flow-dense md:grid-cols-6 md:gap-5",
        compact
          ? "md:auto-rows-auto xl:grid-cols-12"
          : fluidRows
            ? "md:auto-rows-[minmax(180px,auto)] xl:grid-cols-12"
            : "md:auto-rows-[minmax(180px,auto)] xl:grid-cols-12 xl:auto-rows-[180px]",
        className,
      )}
    >
      {children}
    </Tag>
  );
}
