import type { Metadata } from "next";
import { BentoGrid } from "@/components/bento/BentoGrid";
import { BentoTile } from "@/components/bento/BentoTile";
import { Button, ButtonLink } from "@/components/ui/Button";
import { AutoSubmitToggle } from "@/components/ui/AutoSubmitToggle";
import { Toggle } from "@/components/ui/FormControls";
import { setDisplayName, setEmailOptIn } from "@/lib/actions/alerts";
import { requireUser } from "@/lib/auth";
import { getMyProfile } from "@/lib/data/alerts";

export const metadata: Metadata = {
  title: "Settings",
  robots: { index: false },
};

export default async function SettingsPage() {
  await requireUser("/settings");
  const profile = await getMyProfile();

  return (
    <BentoGrid compact>
      <BentoTile cols={12} tone="butter-100" padding="promo" aria-labelledby="settings-title">
        <h1 id="settings-title" className="font-display text-h2">
          Settings
        </h1>
        <p className="mt-1 text-body text-cocoa-600">Your account and how we reach you about price drops.</p>
      </BentoTile>

      {/* Account */}
      <BentoTile cols={6} rows={2} aria-labelledby="account-title" className="md:min-h-[300px]">
        <h2 id="account-title" className="text-h3">
          Account
        </h2>
        <dl className="mt-4">
          <dt className="text-small font-semibold">Email</dt>
          <dd className="text-body text-cocoa-600">{profile?.email ?? "—"}</dd>
        </dl>
        <form action={setDisplayName} className="mt-5 flex flex-col gap-2">
          <label htmlFor="display-name" className="text-small font-semibold">
            Name <span className="font-normal text-cocoa-400">(optional, used in emails)</span>
          </label>
          <div className="flex gap-2">
            <input
              id="display-name"
              name="displayName"
              defaultValue={profile?.displayName ?? ""}
              maxLength={60}
              autoComplete="given-name"
              className="h-11 min-w-0 flex-1 rounded-control border border-cocoa-800/10 bg-white px-3 text-body focus:border-cocoa-500"
            />
            <Button type="submit" variant="secondary">
              Save
            </Button>
          </div>
        </form>
        <form action="/auth/sign-out" method="post" className="mt-auto pt-6">
          <Button type="submit" variant="ghost" className="-ml-3">
            Sign out
          </Button>
        </form>
      </BentoTile>

      {/* Email alerts */}
      <BentoTile cols={3} rows={2} tone="blush-100" aria-labelledby="email-alerts-title" className="md:min-h-[300px]">
        <h2 id="email-alerts-title" className="text-h3">
          Email alerts
        </h2>
        <p className="mt-2 text-small text-cocoa-600">
          One email per price drop, at most once a day per item. Every email has an unsubscribe link.
        </p>
        <form action={setEmailOptIn} className="mt-auto pt-4">
          <AutoSubmitToggle
            id="settings-email"
            name="emailOptIn"
            label="Email me price drops"
            defaultChecked={profile?.emailOptIn ?? true}
            className="w-full"
          />
          <noscript>
            <Button type="submit" size="sm" variant="secondary" className="mt-2">
              Save
            </Button>
          </noscript>
        </form>
      </BentoTile>

      {/* Text alerts (Milestone 6) */}
      <BentoTile cols={3} rows={2} tone="butter-200" aria-labelledby="sms-alerts-title" className="md:min-h-[300px]">
        <h2 id="sms-alerts-title" className="text-h3">
          Text alerts
        </h2>
        <p className="mt-2 text-small text-cocoa-600">
          Get a text when a price drops. Phone verification is coming soon.
        </p>
        <Toggle id="settings-sms" label="Text me price drops" disabled className="mt-auto w-full cursor-not-allowed opacity-60" />
      </BentoTile>

      <BentoTile cols={12} tone="blush-50" aria-label="Your alerts">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-body text-cocoa-600">Manage what you&apos;re watching and your target prices.</p>
          <ButtonLink href="/watchlist" variant="secondary">
            Go to my watchlist
          </ButtonLink>
        </div>
      </BentoTile>
    </BentoGrid>
  );
}
