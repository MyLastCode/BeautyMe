import type { InputHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label: ReactNode;
};

/** 18px checkbox, radius 5, cocoa-500 when checked. */
export function Checkbox({ label, className, id, ...props }: InputProps) {
  return (
    <label htmlFor={id} className={cn("inline-flex cursor-pointer items-center gap-2.5 text-body", className)}>
      <span className="relative inline-flex size-[18px] shrink-0">
        <input
          id={id}
          type="checkbox"
          className="peer size-[18px] cursor-pointer appearance-none rounded-[5px] border-[1.5px] border-cocoa-400 bg-white checked:border-cocoa-500 checked:bg-cocoa-500"
          {...props}
        />
        <svg
          viewBox="0 0 18 18"
          aria-hidden
          className="pointer-events-none absolute inset-0 hidden text-white peer-checked:block"
        >
          <path d="m4.5 9.5 3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      {label}
    </label>
  );
}

export function Radio({ label, className, id, ...props }: InputProps) {
  return (
    <label htmlFor={id} className={cn("inline-flex cursor-pointer items-center gap-2.5 text-body", className)}>
      <input
        id={id}
        type="radio"
        className="size-[18px] shrink-0 cursor-pointer appearance-none rounded-full border-[1.5px] border-cocoa-400 bg-white checked:border-[5px] checked:border-cocoa-500"
        {...props}
      />
      {label}
    </label>
  );
}

/** On/off switch. A styled checkbox with role="switch", so it needs no client JS. */
export function Toggle({ label, className, id, ...props }: InputProps) {
  return (
    <label htmlFor={id} className={cn("inline-flex cursor-pointer items-center justify-between gap-3 text-body", className)}>
      <span>{label}</span>
      <span className="relative inline-flex h-6 w-11 shrink-0">
        <input
          id={id}
          type="checkbox"
          role="switch"
          className="peer h-6 w-11 cursor-pointer appearance-none rounded-full bg-butter-200 transition-colors checked:bg-cocoa-500"
          {...props}
        />
        <span
          aria-hidden
          className="pointer-events-none absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow-tile transition-transform peer-checked:translate-x-5"
        />
      </span>
    </label>
  );
}
