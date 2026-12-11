import Link from "next/link";
import { ButtonLink } from "@/components/ui/Button";
import { getSessionUser } from "@/lib/auth";
import { initials } from "@/lib/format";

/** "Sign in" for visitors, an avatar link to Settings for members. Reads cookies: render inside Suspense. */
export async function AccountNav() {
  const user = await getSessionUser();
  if (!user) {
    return (
      <ButtonLink href="/sign-in" variant="secondary" size="sm">
        Sign in
      </ButtonLink>
    );
  }
  const label = user.email ?? "Account";
  return (
    <Link
      href="/settings"
      aria-label={`Account settings (${label})`}
      title={label}
      className="flex size-9 items-center justify-center rounded-full bg-blush-200 text-small font-semibold text-cocoa-800 hover:bg-blush-300"
    >
      {initials(label.split("@")[0].replace(/[._-]+/g, " ")) || "Me"}
    </Link>
  );
}

/** Same footprint as the button, so the header doesn't jump while the session loads. */
export function AccountNavFallback() {
  return <span aria-hidden className="inline-block h-9 w-[84px] rounded-control bg-butter-100" />;
}
