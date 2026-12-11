"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import { Chip } from "@/components/ui/Chip";
import { formatMoney, formatShortDate } from "@/lib/format";
import { type PricePoint, windowSeries } from "@/lib/price-series";

const RANGES = [30, 90, 180] as const;
type Range = (typeof RANGES)[number];

/**
 * Best-price history as a step area chart (a price holds until it changes).
 * One series, so no legend; hover shows a crosshair + tooltip; a visually
 * hidden table carries the same data for screen readers.
 */
export function PriceChart({ points, now }: { points: PricePoint[]; now: number }) {
  const [range, setRange] = useState<Range>(90);
  const data = useMemo(() => windowSeries(points, range, now), [points, range, now]);

  const prices = data.map((d) => d.price);
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  const pad = Math.max((hi - lo) * 0.25, hi * 0.04);
  // Start the axis where tracking began when that's inside the range, so a few
  // days of history fill the chart instead of hugging its right edge.
  const start = Math.min(Math.max(now - range * 86_400_000, data[0]?.t ?? 0), now - 86_400_000);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex gap-1.5" role="group" aria-label="Chart range">
        {RANGES.map((r) => (
          <Chip
            key={r}
            selected={r === range}
            onClick={() => setRange(r)}
            className="px-2.5 py-1 text-caption"
          >
            {r}d
          </Chip>
        ))}
      </div>

      {data.length === 0 ? (
        <p className="mt-4 text-small text-cocoa-600">No price history yet.</p>
      ) : (
        <>
          <div className="mt-3 min-h-36 flex-1" aria-hidden>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--color-cocoa-800)" strokeOpacity={0.08} />
                <XAxis
                  dataKey="t"
                  type="number"
                  scale="time"
                  domain={[start, now]}
                  ticks={[start, now]}
                  tickFormatter={(t: number) => (t >= now ? "Now" : formatShortDate(t))}
                  tick={{ fontSize: 11, fill: "var(--color-cocoa-600)" }}
                  tickLine={false}
                  axisLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  dataKey="price"
                  domain={[Math.max(0, lo - pad), hi + pad]}
                  tickCount={3}
                  width={44}
                  tickFormatter={(v: number) => `$${Math.round(v)}`}
                  tick={{ fontSize: 11, fill: "var(--color-cocoa-600)" }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  content={ChartTooltip}
                  cursor={{ stroke: "var(--color-cocoa-600)", strokeWidth: 1, strokeDasharray: "3 3" }}
                />
                <Area
                  type="stepAfter"
                  dataKey="price"
                  stroke="var(--color-cocoa-500)"
                  strokeWidth={2.5}
                  fill="var(--color-blush-300)"
                  fillOpacity={0.45}
                  activeDot={{ r: 4, stroke: "var(--color-butter-200)", strokeWidth: 2, fill: "var(--color-cocoa-500)" }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <table className="sr-only">
            <caption>Lowest price over the last {range} days</caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Lowest price</th>
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.t}>
                  <td>{formatShortDate(d.t)}</td>
                  <td>{formatMoney(d.price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}

function ChartTooltip({ active, payload }: TooltipContentProps) {
  const point = payload?.[0]?.payload as PricePoint | undefined;
  if (!active || !point) return null;
  return (
    <div className="rounded-control border border-cocoa-800/10 bg-white px-3 py-2 shadow-tile">
      <p className="text-caption text-cocoa-600">{formatShortDate(point.t)}</p>
      <p className="text-body font-semibold tabular-nums">{formatMoney(point.price)}</p>
    </div>
  );
}
