import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";
import { cn } from "@/lib/cn";

function chipClasses(selected?: boolean, className?: string) {
  return cn(
    "inline-flex items-center rounded-full px-3.5 py-1.5 text-small transition-colors",
    selected
      ? "bg-cocoa-500 text-white"
      : "bg-white text-cocoa-800 border border-cocoa-800/10 hover:border-cocoa-500/40",
    className,
  );
}

export function Chip({
  selected,
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean }) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={chipClasses(selected, className)}
      {...props}
    />
  );
}

export function ChipLink({
  selected,
  className,
  ...props
}: ComponentProps<typeof Link> & { selected?: boolean }) {
  return (
    <Link
      aria-current={selected ? "true" : undefined}
      className={chipClasses(selected, className)}
      {...props}
    />
  );
}
