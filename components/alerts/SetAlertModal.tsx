"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { ProductImage } from "@/components/product/ProductImage";
import { BellIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import { AlertForm, type AlertFormProps } from "./AlertForm";

/**
 * Trigger + "Set a price alert" dialog. Uses <dialog>.showModal(): the browser
 * makes the page behind it inert (focus stays inside) and Esc closes it.
 * Visitors who aren't signed in get a link to sign in instead.
 */
export function SetAlertModal({
  product,
  trigger = "bell",
  triggerClassName,
  ...form
}: Omit<AlertFormProps, "layout" | "onCancel"> & {
  product: { brand: string; name: string; imageUrl: string | null };
  trigger?: "bell" | "edit";
  triggerClassName?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  // Remount the form on each open so a finished "Alert saved" state resets.
  const [session, setSession] = useState(0);
  const title = `${product.brand} ${product.name}`;

  const triggerContent: ReactNode =
    trigger === "bell" ? (
      <>
        <BellIcon size={18} className="origin-top group-hover:animate-wiggle" />
        <span className="sr-only">Set a price alert for {title}</span>
      </>
    ) : (
      "Edit alert"
    );
  const triggerClasses = cn(
    trigger === "bell"
      ? "group flex size-10 items-center justify-center rounded-full bg-blush-100 text-cocoa-800 hover:bg-blush-200"
      : "text-small font-semibold text-cocoa-500 underline-offset-2 hover:underline",
    triggerClassName,
  );

  if (!form.signedIn) {
    return (
      <Link href={`/sign-in?next=${encodeURIComponent(form.returnTo)}`} className={triggerClasses}>
        {triggerContent}
      </Link>
    );
  }

  const open = () => {
    setSession((s) => s + 1);
    dialogRef.current?.showModal();
  };
  const close = () => {
    dialogRef.current?.close();
  };

  return (
    <>
      <button ref={triggerRef} type="button" onClick={open} className={triggerClasses} aria-haspopup="dialog">
        {triggerContent}
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby={`alert-title-${session}`}
        onClose={() => triggerRef.current?.focus()}
        onClick={(e) => {
          if (e.target === e.currentTarget) close(); // click on the backdrop
        }}
        className="m-auto w-[min(480px,calc(100vw-32px))] rounded-tile bg-white p-0 text-cocoa-800 shadow-tile backdrop:bg-cocoa-800/40"
      >
        <div className="flex flex-col gap-5 p-7">
          <div className="flex items-center gap-3">
            <ProductImage src={product.imageUrl} alt="" className="size-14 shrink-0" sizes="56px" />
            <div className="min-w-0">
              <p className="truncate text-body font-semibold">{title}</p>
              {form.currentPrice != null && (
                <p className="text-small text-cocoa-600">Now {formatMoney(form.currentPrice)}</p>
              )}
            </div>
          </div>
          <h2 id={`alert-title-${session}`} className="font-display text-h3">
            Set a price alert
          </h2>
          {session > 0 && <AlertForm key={session} {...form} layout="modal" onCancel={close} />}
        </div>
      </dialog>
    </>
  );
}
