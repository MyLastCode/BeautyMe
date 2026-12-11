import type { Metadata } from "next";
import { AlertActions, AlertCard, alertSummary } from "@/components/alerts/AlertCard";
import { HitCelebration } from "@/components/alerts/HitCelebration";
import { BentoGrid } from "@/components/bento/BentoGrid";
import { BentoTile } from "@/components/bento/BentoTile";
import { ProductImage } from "@/components/product/ProductImage";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink, buttonClasses } from "@/components/ui/Button";
import { ChipLink } from "@/components/ui/Chip";
import { AutoSubmitToggle } from "@/components/ui/AutoSubmitToggle";
import { Toggle } from "@/components/ui/FormControls";
import { SearchBar } from "@/components/ui/SearchBar";
import { setEmailOptIn } from "@/lib/actions/alerts";
import { requireUser } from "@/lib/auth";
import { getMyAlerts, getMyProfile, type AlertStatus, type WatchedAlert } from "@/lib/data/alerts";
import { formatMoney } from "@/lib/format";

export const metadata: Metadata = {
  title: "My Watchlist",
  robots: { index: false },
};

const FILTERS: { value: AlertStatus | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "hit", label: "Price hit" },
  { value: "watching", label: "Watching" },
  { value: "paused", label: "Paused" },
];

export default async function WatchlistPage({ searchParams }: PageProps<"/watchlist">) {
  await requireUser("/watchlist");
  const [sp, alerts, profile] = await Promise.all([searchParams, getMyAlerts(), getMyProfile()]);
  const filter = FILTERS.find((f) => f.value === sp.status)?.value ?? "all";
  const email = profile?.email ?? null;

  const hits = alerts.filter((a) => a.status === "hit");
  const shown = filter === "all" ? alerts : alerts.filter((a) => a.status === filter);
  // The newest price hit gets the big card; everything else is a compact card.
  const featured = filter === "all" || filter === "hit" ? shown.find((a) => a.status === "hit") : undefined;
  const cards = shown.filter((a) => a !== featured);

  return (
    <BentoGrid fluidRows>
      {/* Header — 12×1 */}
      <BentoTile cols={12} tone="butter-100" padding="promo" aria-labelledby="watchlist-title">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 id="watchlist-title" className="font-display text-h2">
              My Watchlist
            </h1>
            <p className="mt-1 text-body text-cocoa-600">
              Watching {alerts.length} {alerts.length === 1 ? "item" : "items"} · {hits.length}{" "}
              {hits.length === 1 ? "price hit" : "price hits"}
            </p>
          </div>
          {alerts.length > 0 && (
            <nav aria-label="Filter alerts" className="flex flex-wrap gap-2">
              {FILTERS.map((f) => (
                <ChipLink
                  key={f.value}
                  href={f.value === "all" ? "/watchlist" : `/watchlist?status=${f.value}`}
                  selected={filter === f.value}
                >
                  {f.label}
                </ChipLink>
              ))}
            </nav>
          )}
        </div>
      </BentoTile>

      {alerts.length === 0 ? (
        <BentoTile cols={12} rows={2} tone="blush-50" padding="hero" aria-labelledby="empty-title">
          <h2 id="empty-title" className="font-display text-h2">
            Your watchlist is empty
          </h2>
          <p className="mt-2 max-w-xl text-body-l text-cocoa-600">
            Tap the bell on any product and we&apos;ll email you when its price drops.
          </p>
          <SearchBar size="lg" id="watchlist-empty-search" className="mt-6 max-w-2xl" />
          <ButtonLink href="/search?sort=deals" variant="secondary" className="mt-4 self-start">
            Find something to watch
          </ButtonLink>
        </BentoTile>
      ) : (
        <>
          {featured && <PriceHitCard alert={featured} email={email} />}

          {cards.map((a) => (
            <BentoTile key={a.id} cols={3} as="article" aria-label={`${a.product.brand} ${a.product.name}`}>
              <AlertCard alert={a} email={email} />
            </BentoTile>
          ))}

          {shown.length === 0 && (
            <BentoTile cols={6} tone="white" aria-label="No matching alerts">
              <p className="text-body text-cocoa-600">No alerts match this filter.</p>
            </BentoTile>
          )}

          <NotificationsTile emailOptIn={profile?.emailOptIn ?? true} />

          <BentoTile cols={6} tone="blush-50" padding="promo" aria-labelledby="find-more-title">
            <h2 id="find-more-title" className="text-h3">
              Find something else to watch
            </h2>
            <SearchBar size="lg" id="watchlist-search" className="mt-4" />
          </BentoTile>
        </>
      )}
    </BentoGrid>
  );
}

function PriceHitCard({ alert, email }: { alert: WatchedAlert; email: string | null }) {
  return (
    <BentoTile cols={6} rows={2} tone="blush-200" padding="promo" as="article" aria-labelledby={`hit-${alert.id}`}>
      <HitCelebration alertId={alert.id} className="left-1/2 top-[45%]" />
      <div className="flex h-full flex-col gap-5 sm:flex-row">
        <ProductImage
          src={alert.product.imageUrl}
          alt={`${alert.product.brand} ${alert.product.name}`}
          tone="blush"
          className="h-44 w-full shrink-0 bg-white sm:h-auto sm:w-44"
          sizes="176px"
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <Badge variant="hit" className="self-start">
            Price hit!
          </Badge>
          <p className="mt-3 text-caption uppercase tracking-wide text-cocoa-600">{alert.product.brand}</p>
          <h2 id={`hit-${alert.id}`} className="line-clamp-2 font-display text-h3 xl:text-h2">
            {alert.product.name}
          </h2>
          <p className="mt-1 text-body tabular-nums text-cocoa-600">{alertSummary(alert)}</p>
          <div className="mt-auto flex flex-col gap-3 pt-4">
            {alert.bestListingId && alert.bestPrice != null && (
              <div>
                <a
                  href={`/go/${alert.bestListingId}`}
                  rel="nofollow sponsored noopener"
                  target="_blank"
                  className={buttonClasses()}
                >
                  Buy now for {formatMoney(alert.bestPrice)}
                  {alert.bestRetailer && <span className="sr-only"> at {alert.bestRetailer} (opens in a new tab)</span>}
                </a>
                {alert.bestRetailer && (
                  <p aria-hidden className="mt-1.5 text-small text-cocoa-600">
                    at {alert.bestRetailer}
                  </p>
                )}
              </div>
            )}
            <AlertActions alert={alert} email={email} />
          </div>
        </div>
      </div>
    </BentoTile>
  );
}

function NotificationsTile({ emailOptIn }: { emailOptIn: boolean }) {
  return (
    <BentoTile cols={3} tone="butter-100" aria-labelledby="notifications-title">
      <h2 id="notifications-title" className="text-body font-semibold">
        Notifications
      </h2>
      <form action={setEmailOptIn} className="mt-3 flex flex-col gap-3">
        <AutoSubmitToggle id="watchlist-email" name="emailOptIn" label="Email" defaultChecked={emailOptIn} />
        <noscript>
          <Button type="submit" size="sm" variant="secondary">
            Save
          </Button>
        </noscript>
      </form>
      <Toggle
        id="watchlist-sms"
        label={<span>Text <span className="text-small text-cocoa-400">(coming soon)</span></span>}
        disabled
        className="mt-3 cursor-not-allowed opacity-60"
      />
    </BentoTile>
  );
}
