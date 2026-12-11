"use client";

import Link from "next/link";
import { useActionState, useId, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Checkbox, Radio } from "@/components/ui/FormControls";
import { SparkleIcon } from "@/components/ui/icons";
import { SparkleBurst } from "@/components/ui/SparkleBurst";
import { saveAlert, type SaveAlertState } from "@/lib/actions/alerts";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";

type Mode = "any_drop" | "target";

export interface AlertFormProps {
  /** Exactly one of variantId / productId. */
  variantId?: string;
  productId?: string;
  currentPrice: number | null;
  returnTo: string;
  signedIn: boolean;
  email?: string | null;
  existing?: { mode: Mode; target: number | null } | null;
  /** "tile": compact, for the product page. "modal": the full Set Alert layout. */
  layout?: "tile" | "modal";
  onCancel?: () => void;
}

export function AlertForm({
  variantId,
  productId,
  currentPrice,
  returnTo,
  signedIn,
  email,
  existing,
  layout = "tile",
  onCancel,
}: AlertFormProps) {
  const id = useId();
  const [mode, setMode] = useState<Mode>(existing?.mode ?? "target");
  const [state, action, pending] = useActionState<SaveAlertState, FormData>(saveAlert, { status: "idle" });
  const suggested = existing?.target ?? (currentPrice != null ? Math.floor(currentPrice * 0.9) : undefined);
  const signInHref = `/sign-in?next=${encodeURIComponent(returnTo)}`;

  if (state.status === "saved") {
    return (
      <div
        role="status"
        className="relative flex flex-1 flex-col gap-2 rounded-control bg-white/70 p-4 animate-glow-once"
      >
        <p className="flex items-center gap-2.5 text-body font-semibold">
          <span className="relative flex size-8 shrink-0 items-center justify-center rounded-full bg-blush-300 text-white animate-pop">
            <SparkleIcon size={16} />
            <SparkleBurst className="left-1/2 top-1/2" />
          </span>
          Alert saved
        </p>
        <p className="text-small text-cocoa-600">
          {state.mode === "target" && state.target != null
            ? `We'll email you when it drops to ${formatMoney(state.target)} or less.`
            : "We'll email you when the price drops."}
        </p>
        <div className={cn("mt-auto flex gap-2", layout === "modal" && "justify-end")}>
          <ButtonLink href="/watchlist" variant="secondary" size="sm">
            View watchlist
          </ButtonLink>
          {onCancel && (
            <Button size="sm" onClick={onCancel}>
              Done
            </Button>
          )}
        </div>
      </div>
    );
  }

  if (state.status === "auth" || (!signedIn && layout === "tile")) {
    return (
      <div className="mt-auto">
        <ButtonLink href={signInHref} fullWidth>
          Notify me
        </ButtonLink>
        <p className="mt-1.5 text-center text-caption text-cocoa-600">Sign in required to save alerts</p>
      </div>
    );
  }

  const priceInput = (
    <div className="flex h-11 items-center rounded-control border border-cocoa-800/10 bg-white px-3 focus-within:border-cocoa-500">
      <span aria-hidden className="text-body text-cocoa-400">
        $
      </span>
      <input
        id={`${id}-price`}
        name="target"
        type="number"
        inputMode="decimal"
        min={0.01}
        step="0.01"
        required={mode === "target"}
        disabled={mode !== "target"}
        defaultValue={suggested}
        aria-label="Target price in dollars"
        className="ml-1 w-full bg-transparent text-body tabular-nums outline-none disabled:text-cocoa-400"
      />
    </div>
  );

  return (
    <form action={action} className="flex flex-1 flex-col gap-3">
      {variantId && <input type="hidden" name="variantId" value={variantId} />}
      {productId && <input type="hidden" name="productId" value={productId} />}

      {layout === "tile" ? (
        <>
          <input type="hidden" name="mode" value={mode} />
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
          {mode === "target" && priceInput}
        </>
      ) : (
        <fieldset className="flex flex-col gap-3">
          <legend className="sr-only">Alert type</legend>
          <Radio
            id={`${id}-any`}
            name="mode"
            value="any_drop"
            checked={mode === "any_drop"}
            onChange={() => setMode("any_drop")}
            label="Tell me about any price drop"
          />
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Radio
              id={`${id}-target`}
              name="mode"
              value="target"
              checked={mode === "target"}
              onChange={() => setMode("target")}
              label="Tell me when it drops below"
            />
            <div className="w-32">{priceInput}</div>
          </div>
        </fieldset>
      )}

      <fieldset className={cn("flex flex-col gap-1.5", layout === "modal" && "mt-2")}>
        <legend className={layout === "modal" ? "mb-2 text-body font-semibold" : "sr-only"}>
          How should we tell you?
        </legend>
        <div className={cn("flex gap-x-4 gap-y-1.5", layout === "modal" ? "flex-col" : "flex-wrap")}>
          <Checkbox
            id={`${id}-email`}
            name="notifyEmail"
            label={layout === "modal" && email ? <span>Email me at <strong>{email}</strong></span> : "Email me"}
            defaultChecked
            className={layout === "tile" ? "text-small" : undefined}
          />
          <Checkbox
            id={`${id}-sms`}
            name="notifySms"
            label={<span>Text me <span className="text-cocoa-400">(coming soon)</span></span>}
            disabled
            className={cn("cursor-not-allowed opacity-70", layout === "tile" && "text-small")}
          />
        </div>
        {layout === "modal" && (
          <p className="mt-1 text-caption text-cocoa-400">
            By checking &ldquo;Text me&rdquo; you agree to receive automated price alert texts from Glow &amp; Save.
            Msg &amp; data rates may apply. Reply STOP to cancel.
          </p>
        )}
      </fieldset>

      {state.status === "error" && (
        <p role="alert" className="text-small text-cocoa-600">
          {state.message}
        </p>
      )}

      {layout === "tile" ? (
        <div className="mt-auto">
          <Button type="submit" fullWidth disabled={pending}>
            {pending ? "Saving…" : existing ? "Update alert" : "Notify me"}
          </Button>
          {existing && (
            <p className="mt-1.5 text-center text-caption text-cocoa-600">
              You&apos;re watching this. <Link href="/watchlist" className="underline">Watchlist</Link>
            </p>
          )}
        </div>
      ) : (
        <div className="mt-2 flex justify-end gap-2">
          {onCancel && (
            <Button variant="secondary" onClick={onCancel}>
              Cancel
            </Button>
          )}
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save alert"}
          </Button>
        </div>
      )}
    </form>
  );
}
