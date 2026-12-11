"use client";

import { useEffect, useState } from "react";
import { Confetti } from "@/components/ui/Confetti";

const KEY = "gs-celebrated-hits";

/**
 * Throws confetti the first time this browser shows a given price hit, then
 * never again for that alert. Skipped entirely under reduced motion.
 */
export function HitCelebration({ alertId, className }: { alertId: string; className?: string }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let seen: string[] = [];
    try {
      seen = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    } catch {
      seen = [];
    }
    if (seen.includes(alertId)) return;
    // Keep the list short; old hits drop off the front.
    localStorage.setItem(KEY, JSON.stringify([...seen, alertId].slice(-50)));
    // Showing confetti is a reaction to browser-only storage, so it has to start here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShow(true);
  }, [alertId]);

  return show ? <Confetti className={className} /> : null;
}
