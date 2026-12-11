import Link from "next/link";
import { SparkleIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

export function Logo({ className, tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  return (
    <Link
      href="/"
      className={cn(
        "group inline-flex items-center gap-2 font-display text-h3 font-semibold",
        tone === "dark" ? "text-cocoa-800" : "text-butter-100",
        className,
      )}
    >
      <SparkleIcon
        size={22}
        className="text-blush-300 animate-twinkle transition-transform duration-500 ease-out group-hover:rotate-90 group-hover:scale-110"
      />
      Glow &amp; Save
    </Link>
  );
}
