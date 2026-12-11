"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Checkbox, Toggle } from "@/components/ui/FormControls";
import { CATEGORIES } from "@/lib/types";

export interface FilterState {
  q: string;
  sort: string;
  categories: string[];
  brands: string[];
  min: number | null;
  max: number | null;
  inStock: boolean;
  onSale: boolean;
}

/**
 * GET form, so filters live in the URL and work without JavaScript.
 * With JavaScript, any change re-runs the search right away.
 */
export function SearchFilters({ state, brands }: { state: FilterState; brands: string[] }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);

  function apply(e?: FormEvent) {
    e?.preventDefault();
    const form = formRef.current;
    if (!form) return;
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(form)) {
      if (typeof value === "string" && value.trim() !== "") params.append(key, value.trim());
    }
    router.replace(`/search?${params}`, { scroll: false });
  }

  return (
    <>
    <button
      type="button"
      aria-expanded={open}
      aria-controls="search-filters"
      onClick={() => setOpen((o) => !o)}
      className="flex w-full items-center justify-between text-body font-semibold md:hidden"
    >
      Filters
      <span aria-hidden>{open ? "−" : "+"}</span>
    </button>
    <form
      id="search-filters"
      ref={formRef}
      action="/search"
      method="get"
      onSubmit={apply}
      onChange={(e) => {
        // Price boxes apply on Enter or blur, not on every keystroke.
        const t = e.target;
        if (!(t instanceof HTMLInputElement && t.type === "number")) apply();
      }} className={`${open ? "flex" : "hidden"} mt-4 flex-col gap-5 md:mt-0 md:flex`}>
      {state.q && <input type="hidden" name="q" value={state.q} />}
      {state.sort !== "relevance" && <input type="hidden" name="sort" value={state.sort} />}

      <fieldset>
        <legend className="text-body font-semibold">Category</legend>
        <div className="mt-2 flex flex-col gap-2">
          {CATEGORIES.map((c) => (
            <Checkbox
              key={c.value}
              id={`cat-${c.value}`}
              name="category"
              value={c.value}
              label={c.label}
              defaultChecked={state.categories.includes(c.value)}
              className="text-small"
            />
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-body font-semibold">Brand</legend>
        <div className="mt-2 flex max-h-48 flex-col gap-2 overflow-y-auto pr-1">
          {brands.map((b) => (
            <Checkbox
              key={b}
              id={`brand-${b}`}
              name="brand"
              value={b}
              label={b}
              defaultChecked={state.brands.includes(b)}
              className="text-small"
            />
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-body font-semibold">Price</legend>
        <div className="mt-2 flex items-center gap-2">
          <PriceInput name="min" label="Minimum price" defaultValue={state.min} placeholder="Min" />
          <span aria-hidden className="text-cocoa-400">–</span>
          <PriceInput name="max" label="Maximum price" defaultValue={state.max} placeholder="Max" />
        </div>
      </fieldset>

      <div className="flex flex-col gap-3">
        <Toggle id="instock" name="instock" value="1" label="In stock only" defaultChecked={state.inStock} className="text-small" />
        <Toggle id="sale" name="sale" value="1" label="On sale" defaultChecked={state.onSale} className="text-small" />
      </div>

      <noscript>
        <Button type="submit" size="sm">Apply filters</Button>
      </noscript>
    </form>
    </>
  );
}

function PriceInput({
  name,
  label,
  defaultValue,
  placeholder,
}: {
  name: string;
  label: string;
  defaultValue: number | null;
  placeholder: string;
}) {
  return (
    <div className="flex h-10 min-w-0 flex-1 items-center rounded-control border border-cocoa-800/10 bg-white px-2.5 focus-within:border-cocoa-500">
      <span aria-hidden className="text-small text-cocoa-400">$</span>
      <input
        name={name}
        type="number"
        inputMode="decimal"
        min={0}
        aria-label={label}
        placeholder={placeholder}
        defaultValue={defaultValue ?? undefined}
        onBlur={(e) => e.currentTarget.form?.requestSubmit()}
        className="ml-1 w-full min-w-0 bg-transparent text-small tabular-nums outline-none"
      />
    </div>
  );
}
