import type { Metadata } from "next";
import { Suspense } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { unsubscribe } from "./actions";

export const metadata: Metadata = {
  title: "Unsubscribe",
  robots: { index: false },
};

/**
 * Linked from every alert email. A button (not the GET itself) does the
 * unsubscribe, so mail scanners that open links don't unsubscribe people.
 * Mail apps' one-click "Unsubscribe" uses POST /unsubscribe/one-click instead.
 */
export default function UnsubscribePage({ searchParams }: PageProps<"/unsubscribe">) {
  return (
    <div className="flex justify-center py-6 md:py-12">
      <section
        aria-labelledby="unsub-title"
        className="w-full max-w-[480px] rounded-tile border border-cocoa-800/10 bg-white p-7 shadow-tile md:p-10"
      >
        <h1 id="unsub-title" className="font-display text-h2">
          Email alerts
        </h1>
        <Suspense fallback={<div className="h-24" />}>
          <UnsubscribeBody searchParams={searchParams} />
        </Suspense>
      </section>
    </div>
  );
}

async function UnsubscribeBody({ searchParams }: Pick<PageProps<"/unsubscribe">, "searchParams">) {
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";
  const done = sp.done === "1";
  const failed = sp.done === "0";

  if (done) {
    return (
      <div role="status" className="mt-3">
        <p className="text-body text-cocoa-600">
          You&apos;re unsubscribed. We won&apos;t email you price alerts anymore. Your watchlist is still saved, and
          you can turn emails back on in Settings at any time.
        </p>
        <ButtonLink href="/settings" variant="secondary" className="mt-5">
          Open settings
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="mt-3">
      {failed && (
        <p role="alert" className="mb-3 rounded-control bg-blush-100 px-4 py-3 text-small">
          That unsubscribe link isn&apos;t valid anymore. Sign in and turn off emails in Settings instead.
        </p>
      )}
      <p className="text-body text-cocoa-600">Stop all price alert emails from Glow &amp; Save?</p>
      <form action={unsubscribe} className="mt-5 flex flex-wrap gap-2">
        <input type="hidden" name="token" value={token} />
        <Button type="submit">Unsubscribe</Button>
        <ButtonLink href="/" variant="secondary">
          Keep my alerts
        </ButtonLink>
      </form>
    </div>
  );
}
