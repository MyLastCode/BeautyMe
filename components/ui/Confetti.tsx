import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";

const COLORS = ["bg-blush-300", "bg-butter-300", "bg-cocoa-400", "bg-white", "bg-cocoa-500"];
const COUNT = 32;

// Deterministic spread so server and client agree: pieces fan out evenly with
// a little jitter in distance, height, size and spin.
const PIECES = Array.from({ length: COUNT }, (_, i) => {
  const jitter = (n: number) => ((i * 9301 + n * 49297) % 233280) / 233280; // 0–1
  const side = i % 2 === 0 ? -1 : 1;
  return {
    dx: Math.round(side * (30 + jitter(1) * 220)),
    up: Math.round(-50 - jitter(2) * 110),
    fall: Math.round(140 + jitter(3) * 180),
    spin: Math.round((jitter(4) - 0.5) * 900),
    w: 6 + Math.round(jitter(5) * 4),
    h: 9 + Math.round(jitter(6) * 6),
    round: jitter(7) > 0.7,
    color: COLORS[i % COLORS.length],
    delay: Math.round(jitter(8) * 180),
    duration: 1500 + Math.round(jitter(9) * 700),
  };
});

/**
 * A one-off burst of confetti from a point. Decorative and CSS-only: put it
 * inside a `relative` parent and position it with className.
 */
export function Confetti({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("pointer-events-none absolute z-10 size-0", className)}>
      {PIECES.map((p, i) => (
        <span
          key={i}
          className={cn("absolute left-0 top-0", p.color, p.round ? "rounded-full" : "rounded-[2px]")}
          style={
            {
              width: p.w,
              height: p.round ? p.w : p.h,
              "--dx": `${p.dx}px`,
              "--up": `${p.up}px`,
              "--fall": `${p.fall}px`,
              "--spin": `${p.spin}deg`,
              animation: `confetti ${p.duration}ms cubic-bezier(0.2, 0.6, 0.35, 1) ${p.delay}ms both`,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}
