"use client";

import { useId, useState } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/FormControls";
import { cn } from "@/lib/cn";

type Mode = "any_drop" | "target";

/**
 * Price alert form. Saving needs an account (Milestone 5); until then the
 * button sends the visitor to sign in and come back to this product.
 */
export function AlertForm({
  currentPrice,
  returnTo,
  signedIn = false,
}: {
  currentPrice: number | null;
  returnTo: string;
  signedIn?: boolean;
}) {
  const id = useId();
  const [mode, setMode] = useState<Mode>("target");
  const suggested = currentPrice != null ? Math.floor(currentPrice * 0.9) : undefined;

  return (
    <form className="flex flex-1 flex-col gap-3" onSubmit={(e) => e.preventDefault()}>
      <div role="radiogroup" aria-label="Alert type" className="grid grid-cols-2 rounded-control bg-white/70 p-1">
        {(
          [
            ["any_drop", "Any drop"],
            ["target", "Below a price"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={mode === value}
            onClick={() => setMode(value)}
            className={cn(
              "rounded-[10px] px-2 py-1.5 text-small font-semibold transition-colors",
              mode === value ? "bg-cocoa-500 text-white" : "text-cocoa-600 hover:text-cocoa-800",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "target" && (
        <div>
          <label htmlFor={`${id}-price`} className="sr-only">
            Target price in dollars
          </label>
          <div className="flex h-11 items-center rounded-control border border-cocoa-800/10 bg-white px-3 focus-within:border-cocoa-500">
            <span aria-hidden className="text-body text-cocoa-400">
              $
            </span>
            <input
              id={`${id}-price`}
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              defaultValue={suggested}
              className="ml-1 w-full bg-transparent text-body tabular-nums outline-none"
            />
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
        <Checkbox id={`${id}-email`} label="Email me" defaultChecked className="text-small" />
        <Checkbox id={`${id}-sms`} label="Text me" className="text-small" />
      </div>

      <div className="mt-auto">
        {signedIn ? (
          <button type="submit" className="w-full rounded-control bg-cocoa-500 px-4 py-2.5 font-semibold text-white">
            Notify me
          </button>
        ) : (
          <>
            <ButtonLink href={`/sign-in?next=${encodeURIComponent(returnTo)}`} fullWidth>
              Notify me
            </ButtonLink>
            <p className="mt-1.5 text-center text-caption text-cocoa-600">Sign in required to save alerts</p>
          </>
        )}
      </div>
    </form>
  );
}
