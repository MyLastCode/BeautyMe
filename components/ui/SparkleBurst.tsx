import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";
import { SparkleIcon } from "./icons";

// Eight sparkles fly outward at different angles, distances and sizes.
const SPARKS = [
  { angle: -90, dist: 46, size: 14, tone: "text-blush-300", spin: 120 },
  { angle: -40, dist: 54, size: 10, tone: "text-butter-300", spin: -90 },
  { angle: 5, dist: 44, size: 12, tone: "text-cocoa-400", spin: 160 },
  { angle: 50, dist: 52, size: 9, tone: "text-blush-300", spin: -140 },
  { angle: 95, dist: 40, size: 13, tone: "text-butter-300", spin: 100 },
  { angle: 140, dist: 50, size: 10, tone: "text-blush-300", spin: -120 },
  { angle: 185, dist: 46, size: 12, tone: "text-cocoa-400", spin: 90 },
  { angle: 230, dist: 54, size: 9, tone: "text-butter-300", spin: -160 },
];

/**
 * A one-off burst of sparkles around a point, for small celebrations like
 * saving an alert. Purely decorative and CSS-only; place it inside a
 * `relative` parent and position it with className (it centres on that spot).
 */
export function SparkleBurst({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("pointer-events-none absolute size-0", className)}>
      {SPARKS.map((s, i) => {
        const rad = (s.angle * Math.PI) / 180;
        const style = {
          "--dx": `${Math.round(Math.cos(rad) * s.dist)}px`,
          "--dy": `${Math.round(Math.sin(rad) * s.dist)}px`,
          "--spin": `${s.spin}deg`,
          animation: `burst 900ms cubic-bezier(0.2, 0.7, 0.3, 1) ${i * 25}ms both`,
        } as CSSProperties;
        return (
          <span key={i} className={cn("absolute left-0 top-0", s.tone)} style={style}>
            <SparkleIcon size={s.size} />
          </span>
        );
      })}
    </span>
  );
}
