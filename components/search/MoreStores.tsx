"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";

type State = "idle" | "loading" | "found" | "none" | "limited" | "paused" | "error";

/**
 * "Can't find it?" tile body. Runs a live store search through /api/search,
 * automatically when the catalog had few matches, or when the shopper asks.
 * Runs in the browser after load, so crawlers never trigger paid lookups.
 */
export function MoreStores({ query, auto }: { query: string; auto: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<State>("idle");
  const [found, setFound] = useState(0);
  const started = useRef(false);

  const run = useCallback(async () => {
    setState("loading");
    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ q: query }),
      });
      const data = (await res.json().catch(() => ({}))) as { status?: string; found?: number };
      const n = data.found ?? 0;
      if (data.status === "rate_limited") return setState("limited");
      if (data.status === "budget" && n === 0) return setState("paused");
      if (!res.ok && n === 0) return setState("error");
      setFound(n);
      setState(n > 0 ? "found" : "none");
      if (n > 0) router.refresh();
    } catch {
      setState("error");
    }
  }, [query, router]);

  useEffect(() => {
    if (!auto || !query || started.current) return;
    started.current = true;
    // Defer so the effect doesn't set state synchronously.
    queueMicrotask(run);
  }, [auto, query, run]);

  if (!query) {
    return (
      <p className="mt-2 text-body text-cocoa-600">
        Search for a product and we can check more stores for it.
      </p>
    );
  }

  const message: Record<State, string> = {
    idle: `We can check more stores for “${query}” and add what we find.`,
    loading: `Checking more stores for “${query}”…`,
    found: `Found ${found} ${found === 1 ? "product" : "products"}. ${found === 1 ? "It’s" : "They’re"} in your results now.`,
    none: `We checked more stores but didn’t find anything new for “${query}”.`,
    limited: "Lots of searches right now. Please try again in a minute.",
    paused: "Live store search is paused for now. Please try again later.",
    error: "Something went wrong checking more stores. Please try again.",
  };

  return (
    <>
      <p className="mt-2 text-body text-cocoa-600" aria-live="polite">
        {message[state]}
      </p>
      <div className="mt-auto pt-4">
        {(state === "idle" || state === "error" || state === "limited") && (
          <Button variant="primary" fullWidth onClick={run}>
            {state === "idle" ? "Search more stores" : "Try again"}
          </Button>
        )}
        {state === "loading" && (
          <Button variant="primary" fullWidth disabled>
            <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            Searching…
          </Button>
        )}
      </div>
    </>
  );
}
