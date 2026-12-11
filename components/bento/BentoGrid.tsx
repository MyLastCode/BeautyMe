import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Bento layout (CLAUDE.md §5.2).
 * - < 768px: one column, tiles at their natural height, in DOM order.
 * - 768–1279px: 6 columns; rows grow if content needs it.
 * - ≥ 1280px: 12 columns, 20px gap, fixed 180px row unit.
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
  return (
    <Tag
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
