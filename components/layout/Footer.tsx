import Link from "next/link";
import { Logo } from "./Logo";

const links = [
  { href: "/about", label: "About" },
  { href: "/disclosure", label: "Disclosure" },
  { href: "/privacy", label: "Privacy" },
  { href: "/contact", label: "Contact" },
];

export function Footer() {
  return (
    <footer className="container-page mt-auto pt-10 pb-6">
      <div className="flex flex-col gap-6 rounded-tile bg-cocoa-800 p-8 md:flex-row md:items-end md:justify-between md:p-10">
        <div>
          <Logo tone="light" />
          <p className="mt-3 max-w-md text-small text-blush-100">
            We may earn a commission when you buy through our links.
          </p>
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-small text-butter-100">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="hover:underline focus-visible:outline-butter-100">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
