"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";

type State = "idle" | "loading" | "none" | "limited" | "paused" | "error";

/**
 * First price lookup for a catalog product. Runs only on click: each lookup
 * costs paid SerpApi searches, so page views (people or crawlers) never do.
 */
export function CheckPrices({ productId }: { productId: string }) {
  const router = useRouter();
  const [state, setState] = useState<State>("idle");

  async function run() {
    setState("loading");
    try {
      const res = await fetch("/api/price-product", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      const data = (await res.json().catch(() => ({}))) as { status?: string; found?: boolean };
      if (data.status === "rate_limited") return setState("limited");
      if (data.status === "budget") return setState("paused");
      if (!res.ok) return setState("error");
      if (data.found) {
        router.refresh();
        return; // stay in "loading" until the refreshed page replaces this tile
      }
      setState("none");
      router.refresh();
    } catch {
      setState("error");
    }
  }

  const message: Record<State, string> = {
    idle: "We haven’t checked stores for this one yet. It only takes a few seconds.",
    loading: "Checking stores…",
    none: "We looked, but couldn’t find this at the stores we check.",
    limited: "Lots of price checks right now. Please try again in a minute.",
    paused: "Price checks are paused for now. Please try again later.",
    error: "Something went wrong checking prices. Please try again.",
  };

  return (
    <>
      <p className="mt-2 text-body text-cocoa-600" aria-live="polite">
        {message[state]}
      </p>
      <div className="mt-auto pt-5">
        {(state === "idle" || state === "error" || state === "limited") && (
          <Button variant="primary" fullWidth onClick={run}>
            {state === "idle" ? "Check prices" : "Try again"}
          </Button>
        )}
        {state === "loading" && (
          <Button variant="primary" fullWidth disabled>
            <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            Checking…
          </Button>
        )}
      </div>
    </>
  );
}
