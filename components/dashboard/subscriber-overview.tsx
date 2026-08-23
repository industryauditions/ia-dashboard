"use client";

import { useMemo } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDown,
  ArrowUp,
  Users,
  CreditCard,
  UserPlus,
  Sparkles,
} from "lucide-react";

import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

// Server Components can't pass function/component references (like a
// Lucide icon component) as props to a Client Component — Next.js will
// throw at runtime. So metrics carry a serializable icon *key* instead,
// and this client component resolves it to the actual icon locally.
export type OverviewMetricIcon = "users" | "revenuecat" | "stripe" | "new_subscribers";

const ICONS: Record<OverviewMetricIcon, typeof Users> = {
  users: Users,
  revenuecat: Sparkles,
  stripe: CreditCard,
  new_subscribers: UserPlus,
};

export type OverviewMetric = {
  label: string;
  value: string;
  icon: OverviewMetricIcon;
  /** percentage change vs ~7 days ago, or null if not enough history yet */
  deltaPct: number | null;
};

export type SubscriberHistoryPoint = {
  /** ISO date string for the calendar day this point represents */
  date: string;
  /** short label for the x-axis, e.g. "Aug 17" */
  label: string;
  /** total combined (RevenueCat + Stripe) active subscriber count, or null
   * if no snapshot had landed yet as of that day */
  subscribers: number | null;
};

function DeltaBadge({ value }: { value: number | null }) {
  if (value === null) {
    return (
      <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
        —
      </span>
    );
  }
  const isUp = value >= 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-medium",
        isUp
          ? "bg-emerald-100 text-emerald-700"
          : "bg-red-100 text-red-700"
      )}
    >
      {isUp ? (
        <ArrowUp className="h-3 w-3" />
      ) : (
        <ArrowDown className="h-3 w-3" />
      )}
      {Math.abs(value).toFixed(1)}%
    </span>
  );
}

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { value: number | null }[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0 || payload[0].value === null) return null;
  return (
    <div className="rounded-lg border bg-white px-3 py-2 shadow-md">
      <p className="text-xs font-semibold text-foreground">{label}</p>
      <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
        <span className="h-2 w-2 rounded-full bg-foreground/60" />
        Subscribers
        <span className="font-semibold text-foreground">
          {payload[0].value.toLocaleString()}
        </span>
      </div>
    </div>
  );
}

export function SubscriberOverview({
  metrics,
  history,
}: {
  metrics: OverviewMetric[];
  history: SubscriberHistoryPoint[];
}) {
  const knownPoints = history.filter((h) => h.subscribers !== null);
  const hasEnoughHistory = knownPoints.length >= 2;

  const yDomain = useMemo(() => {
    if (knownPoints.length === 0) return [0, 10];
    const values = knownPoints.map((h) => h.subscribers as number);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const pad = Math.max(5, Math.round((max - min) * 0.15));
    return [Math.max(0, min - pad), max + pad];
  }, [knownPoints]);

  const average =
    knownPoints.length > 0
      ? Math.round(
          knownPoints.reduce((sum, h) => sum + (h.subscribers as number), 0) /
            knownPoints.length
        )
      : null;

  return (
    <Card className="overflow-hidden p-0">
      <div className="grid grid-cols-2 divide-y divide-border sm:grid-cols-4 sm:divide-y-0 sm:divide-x">
        {metrics.map((m) => {
          const Icon = ICONS[m.icon];
          return (
          <div key={m.label} className="p-5">
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Icon className="h-4 w-4" />
              {m.label}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <span className="text-2xl font-semibold tracking-tight">
                {m.value}
              </span>
              <DeltaBadge value={m.deltaPct} />
            </div>
          </div>
          );
        })}
      </div>

      <div className="border-t p-5">
        <p className="mb-3 text-xs font-medium text-muted-foreground">Last 7 days</p>
        {hasEnoughHistory ? (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={history}
                margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="hsl(var(--border))"
                />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
                  minTickGap={24}
                />
                <YAxis
                  domain={yDomain}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
                  width={48}
                />
                <Tooltip
                  content={<CustomTooltip />}
                  cursor={{ stroke: "hsl(var(--muted-foreground))", strokeDasharray: "4 4" }}
                />
                <Line
                  type="monotone"
                  dataKey="subscribers"
                  stroke="hsl(var(--foreground))"
                  strokeWidth={2}
                  dot={{ r: 3, fill: "hsl(var(--foreground))", strokeWidth: 0 }}
                  activeDot={{ r: 4 }}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="flex h-64 w-full items-center justify-center rounded-md border border-dashed">
            <p className="max-w-xs text-center text-sm text-muted-foreground">
              Not enough history yet to chart a trend — this fills in
              automatically as new snapshots come in.
            </p>
          </div>
        )}
      </div>

      {knownPoints.length > 0 && (
        <div className="overflow-x-auto border-t">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b bg-muted/30 text-xs text-muted-foreground">
                <th className="px-5 py-2 text-left font-medium">Summary</th>
                {history.map((h) => (
                  <th key={h.date} className="px-3 py-2 text-right font-medium whitespace-nowrap">
                    {h.label}
                  </th>
                ))}
                <th className="px-5 py-2 text-right font-medium whitespace-nowrap">
                  7-Day Avg
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="px-5 py-3 font-medium">Subscribers</td>
                {history.map((h) => (
                  <td key={h.date} className="px-3 py-3 text-right tabular-nums">
                    {h.subscribers !== null ? h.subscribers.toLocaleString() : "—"}
                  </td>
                ))}
                <td className="px-5 py-3 text-right font-semibold tabular-nums">
                  {average !== null ? average.toLocaleString() : "—"}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
