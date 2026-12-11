import Link from "next/link";
import { Suspense } from "react";
import { SearchBar } from "@/components/ui/SearchBar";
import { AccountNav, AccountNavFallback } from "./AccountNav";
import { Logo } from "./Logo";

const nav = [
  { href: "/search?sort=deals", label: "Deals" },
  { href: "/#categories", label: "Categories" },
  { href: "/watchlist", label: "My Watchlist" },
];

export function Header() {
  return (
    <header className="container-page pt-5 pb-6">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Logo />
        <SearchBar
          size="sm"
          id="header-search"
          className="order-last w-full md:order-none md:w-[340px]"
        />
        <nav aria-label="Main" className="ml-auto hidden lg:block">
          <ul className="flex items-center gap-6 text-body font-medium text-cocoa-600">
            {nav.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="hover:text-cocoa-800">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto lg:ml-0">
          <Suspense fallback={<AccountNavFallback />}>
            <AccountNav />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
