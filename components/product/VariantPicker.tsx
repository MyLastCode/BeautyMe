import Link from "next/link";
import { cn } from "@/lib/cn";
import type { Variant } from "@/lib/data/catalog";

/**
 * Shade + size pickers as plain links (?variant=id), so prices update with a
 * server render and the URL is shareable. Picking a shade keeps the current
 * size when that combination exists, and vice versa.
 */
export function VariantPicker({
  slug,
  variants,
  selected,
}: {
  slug: string;
  variants: Variant[];
  selected: Variant;
}) {
  const shades = unique(variants.map((v) => v.shade));
  const sizes = unique(variants.map((v) => v.size_label));

  const hrefFor = (v: Variant) =>
    v.is_default ? `/product/${slug}` : `/product/${slug}?variant=${v.id}`;

  const pick = (shade: string | null, size: string | null) =>
    variants.find((v) => v.shade === shade && v.size_label === size) ??
    variants.find((v) => (shade !== selected.shade ? v.shade === shade : v.size_label === size))!;

  return (
    <div className="space-y-3">
      {shades.length > 0 && (
        <div>
          <p className="text-small text-cocoa-600">
            Shade: <span className="font-semibold text-cocoa-800">{selected.shade}</span>
          </p>
          <ul className="mt-1.5 flex flex-wrap gap-2">
            {shades.map((shade) => {
              const v = pick(shade, selected.size_label);
              const active = shade === selected.shade;
              return (
                <li key={shade}>
                  <Link
                    href={hrefFor(v)}
                    scroll={false}
                    aria-current={active ? "true" : undefined}
                    className={cn(
                      "inline-flex rounded-full border border-cocoa-800/10 bg-blush-50 px-3.5 py-1.5 text-small",
                      active ? "ring-[2.5px] ring-cocoa-500 ring-offset-1" : "hover:border-cocoa-500/40",
                    )}
                  >
                    {shade}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {sizes.length > 0 && (
        <div>
          <p className="text-small text-cocoa-600">Size</p>
          <ul className="mt-1.5 flex flex-wrap gap-2">
            {sizes.map((size) => {
              const v = pick(selected.shade, size);
              const active = size === selected.size_label;
              return (
                <li key={size}>
                  <Link
                    href={hrefFor(v)}
                    scroll={false}
                    aria-current={active ? "true" : undefined}
                    className={cn(
                      "inline-flex rounded-full px-3.5 py-1.5 text-small transition-colors",
                      active
                        ? "bg-cocoa-500 text-white"
                        : "border border-cocoa-800/10 bg-white hover:border-cocoa-500/40",
                    )}
                  >
                    {size}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function unique(values: (string | null)[]) {
  return [...new Set(values.filter((v): v is string => v != null))];
}
