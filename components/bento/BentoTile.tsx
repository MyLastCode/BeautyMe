import type { ElementType, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type TileTone =
  | "white"
  | "butter-100"
  | "butter-200"
  | "blush-50"
  | "blush-100"
  | "blush-200";

export type TilePadding = "default" | "promo" | "hero" | "none";

type Span = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
type RowSpan = 1 | 2 | 3 | 4 | 5 | 6;

// Literal class names so Tailwind can see them.
const xlCols: Record<Span, string> = {
  1: "xl:col-span-1", 2: "xl:col-span-2", 3: "xl:col-span-3", 4: "xl:col-span-4",
  5: "xl:col-span-5", 6: "xl:col-span-6", 7: "xl:col-span-7", 8: "xl:col-span-8",
  9: "xl:col-span-9", 10: "xl:col-span-10", 11: "xl:col-span-11", 12: "xl:col-span-12",
};
const mdCols: Record<1 | 2 | 3 | 6, string> = {
  1: "md:col-span-1", 2: "md:col-span-2", 3: "md:col-span-3", 6: "md:col-span-6",
};
const rowSpans: Record<RowSpan, string> = {
  1: "md:row-span-1", 2: "md:row-span-2", 3: "md:row-span-3",
  4: "md:row-span-4", 5: "md:row-span-5", 6: "md:row-span-6",
};

/** Tablet (6-col) span: 12→6, 9/8→6, 6→6, 4/3→3. */
function tabletSpan(cols: Span): 1 | 2 | 3 | 6 {
  if (cols >= 6) return 6;
  if (cols >= 3) return 3;
  return cols as 1 | 2;
}

const tones: Record<TileTone, string> = {
  white: "bg-white",
  "butter-100": "bg-butter-100",
  "butter-200": "bg-butter-200",
  "blush-50": "bg-blush-50",
  "blush-100": "bg-blush-100",
  "blush-200": "bg-blush-200",
};

const paddings: Record<TilePadding, string> = {
  default: "p-6",
  promo: "p-7 xl:p-8",
  hero: "p-6 md:p-10",
  none: "",
};

export function BentoTile({
  cols,
  rows = 1,
  tone = "white",
  padding = "default",
  as: Tag = "section",
  className,
  children,
  ...rest
}: {
  cols: Span;
  rows?: RowSpan;
  tone?: TileTone;
  padding?: TilePadding;
  as?: ElementType;
  className?: string;
  children: ReactNode;
  id?: string;
  "aria-labelledby"?: string;
  "aria-label"?: string;
}) {
  return (
    <Tag
      className={cn(
        "relative flex flex-col overflow-hidden rounded-tile border border-cocoa-800/10 shadow-tile",
        mdCols[tabletSpan(cols)],
        xlCols[cols],
        rowSpans[rows],
        tones[tone],
        paddings[padding],
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  );
}
