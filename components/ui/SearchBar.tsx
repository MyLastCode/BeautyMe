import { cn } from "@/lib/cn";
import { SearchIcon } from "./icons";

const PLACEHOLDER = "Search a product, brand or tool…";

/**
 * Plain GET form to /search, so it works without JavaScript.
 * `lg` is the hero search, `sm` the compact header search.
 */
export function SearchBar({
  size = "lg",
  defaultValue,
  className,
  id,
}: {
  size?: "lg" | "sm";
  defaultValue?: string;
  className?: string;
  id?: string;
}) {
  const inputId = id ?? `search-${size}`;
  const lg = size === "lg";

  return (
    <form
      action="/search"
      method="get"
      role="search"
      className={cn(
        "flex shrink-0 items-center border border-cocoa-800/10 bg-white transition-shadow focus-within:border-cocoa-500 focus-within:shadow-tile",
        lg ? "h-16 rounded-search pl-5 pr-2" : "h-11 rounded-control pl-4 pr-1",
        className,
      )}
    >
      <label htmlFor={inputId} className="sr-only">
        Search products
      </label>
      {lg && <SearchIcon size={22} className="mr-3 shrink-0 text-cocoa-400" />}
      <input
        id={inputId}
        name="q"
        type="search"
        required
        defaultValue={defaultValue}
        placeholder={PLACEHOLDER}
        autoComplete="off"
        className={cn(
          "min-w-0 flex-1 bg-transparent text-cocoa-800 outline-none [&::-webkit-search-cancel-button]:hidden",
          lg ? "text-body-l" : "text-small",
        )}
      />
      <button
        type="submit"
        aria-label={lg ? undefined : "Search"}
        className={cn(
          "inline-flex shrink-0 items-center justify-center gap-2 bg-cocoa-500 font-semibold text-white transition-colors hover:bg-cocoa-600",
          lg ? "h-12 rounded-control px-5 text-body" : "size-9 rounded-[10px]",
        )}
      >
        {lg ? (
          <>
            <SearchIcon size={18} />
            <span className="hidden sm:inline">Search</span>
            <span className="sr-only sm:hidden">Search</span>
          </>
        ) : (
          <SearchIcon size={18} />
        )}
      </button>
    </form>
  );
}
