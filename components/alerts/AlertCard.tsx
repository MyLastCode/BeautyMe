import Link from "next/link";
import { ProductImage } from "@/components/product/ProductImage";
import { Badge } from "@/components/ui/Badge";
import { deleteAlert, setAlertActive } from "@/lib/actions/alerts";
import type { WatchedAlert } from "@/lib/data/alerts";
import { formatMoney } from "@/lib/format";
import { SetAlertModal } from "./SetAlertModal";

export const STATUS_LABEL = { hit: "Price hit!", watching: "Watching", paused: "Paused" } as const;

export function alertSummary(a: WatchedAlert) {
  const target = a.alertType === "target" && a.targetPrice != null ? `Target ${formatMoney(a.targetPrice)}` : "Any drop";
  const now = a.bestPrice != null ? `Now ${formatMoney(a.bestPrice)}` : "Out of stock";
  return `${target} · ${now}`;
}

/** Edit (modal), Pause/Resume and Remove for one alert. */
export function AlertActions({ alert, email }: { alert: WatchedAlert; email: string | null }) {
  const title = `${alert.product.brand} ${alert.product.name}`;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <SetAlertModal
        trigger="edit"
        variantId={alert.variantId}
        product={{ brand: alert.product.brand, name: alert.product.name, imageUrl: alert.product.imageUrl }}
        currentPrice={alert.bestPrice}
        signedIn
        email={email}
        returnTo="/watchlist"
        existing={{ mode: alert.alertType, target: alert.targetPrice }}
      />
      <form action={setAlertActive}>
        <input type="hidden" name="id" value={alert.id} />
        <input type="hidden" name="active" value={String(!alert.isActive)} />
        <button type="submit" className="text-small font-semibold text-cocoa-600 hover:text-cocoa-800">
          {alert.isActive ? "Pause" : "Resume"}
          <span className="sr-only"> alert for {title}</span>
        </button>
      </form>
      <form action={deleteAlert}>
        <input type="hidden" name="id" value={alert.id} />
        <button type="submit" className="text-small font-semibold text-cocoa-600 hover:text-cocoa-800">
          Remove<span className="sr-only"> alert for {title}</span>
        </button>
      </form>
    </div>
  );
}

/** Compact watchlist row (3×1 tile content). */
export function AlertCard({ alert, email }: { alert: WatchedAlert; email: string | null }) {
  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex items-start gap-3">
        <ProductImage src={alert.product.imageUrl} alt="" className="size-14 shrink-0" sizes="56px" />
        <div className="min-w-0 flex-1">
          <p className="text-caption uppercase tracking-wide text-cocoa-400">{alert.product.brand}</p>
          <Link
            href={`/product/${alert.product.slug}`}
            className="line-clamp-2 text-body font-semibold leading-snug hover:text-cocoa-600"
          >
            {alert.product.name}
          </Link>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-small tabular-nums text-cocoa-600">{alertSummary(alert)}</p>
        <Badge variant={alert.status === "hit" ? "hit" : "low90"} className={alert.status === "paused" ? "opacity-70" : undefined}>
          {STATUS_LABEL[alert.status]}
        </Badge>
      </div>
      <div className="mt-auto">
        <AlertActions alert={alert} email={email} />
      </div>
    </div>
  );
}
