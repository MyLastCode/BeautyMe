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
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "section" | "main";
}) {
  return (
    <Tag
      className={cn(
        "grid grid-cols-1 gap-4",
        "md:grid-flow-dense md:grid-cols-6 md:auto-rows-[minmax(180px,auto)] md:gap-5",
        "xl:grid-cols-12 xl:auto-rows-[180px]",
        className,
      )}
    >
      {children}
    </Tag>
  );
}
