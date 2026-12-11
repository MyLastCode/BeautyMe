import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type BadgeVariant = "lowest" | "discount" | "low90" | "hit";

const variants: Record<BadgeVariant, string> = {
  lowest: "bg-butter-300 badge-shine",
  discount: "bg-blush-300",
  low90: "bg-white border border-cocoa-800/10",
  hit: "bg-white border border-cocoa-800/10 animate-glow-pulse",
};

export function Badge({
  variant,
  children,
  className,
}: {
  variant: BadgeVariant;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-caption font-medium text-cocoa-800",
        variants[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
