"use client";

import { useEffect, useRef } from "react";
import { formatMoneyWhole } from "@/lib/format";

const DURATION = 1400;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * A dollar amount that counts up from $0 the first time it scrolls into view.
 * Server HTML and screen readers carry the final amount; reduced-motion users
 * see it without the count. Frames write straight to the DOM, not React state.
 */
export function CountUp({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || value <= 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!("IntersectionObserver" in window)) return;

    let frame = 0;
    el.textContent = formatMoneyWhole(0);
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        io.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / DURATION);
          el.textContent = formatMoneyWhole(Math.round(value * easeOut(t)));
          if (t < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      el.textContent = formatMoneyWhole(value);
    };
  }, [value]);

  return (
    <span className={className}>
      <span ref={ref} aria-hidden>
        {formatMoneyWhole(value)}
      </span>
      <span className="sr-only">{formatMoneyWhole(value)}</span>
    </span>
  );
}
