"use client";

import { useEffect } from "react";
import { rememberMorph } from "@/lib/morph-store";

/** Notes which product photo was clicked (see lib/morph-store). Renders nothing. */
export function MorphTracker() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.('a[href^="/product/"]');
      if (!link) return;
      const img = link.closest("article")?.querySelector("[data-morph-src]") ?? link.querySelector("[data-morph-src]");
      const slug = link.getAttribute("href")?.split(/[/?#]/)[2];
      const src = img?.getAttribute("data-morph-src");
      if (slug && src) rememberMorph(slug, src);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}
