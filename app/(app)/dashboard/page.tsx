import { subDays, startOfDay, format as formatDay } from "date-fns";
import { DollarSign, Wallet, History, Landmark, TrendingUp } from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import { StatCard } from "@/components/dashboard/stat-card";
import { SubscriberOverviewClient } from "@/components/dashboard/subscriber-overview-client";
import type {
  OverviewMetric,
  SubscriberHistoryPoint,
} from "@/components/dashboard/subscriber-overview";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency, formatNumber, formatDateTime, formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

const OWNER_EMAIL = "danny@industryauditions.com";

function pctChange(current: number, previous: number): number | null {
  if (!previous) return null;
  return ((current - previous) / previous) * 100;
}

export default async function DashboardPage() {
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const isOwner = user?.email === OWNER_EMAIL;

  const [{ data: countsRaw }, latestRevenueResult, currentFyResult, priorFyResult, allTimeResult] =
    await Promise.all([
      supabase
        .from("subscriber_counts_public")
        .select(
          "fetched_at, source, active_subscriptions, revenuecat_active_subscriptions, stripe_active_subscriptions"
        )
        .order("fetched_at", { ascending: true })
        .limit(200),
      isOwner
        ? supabase
            .from("subscriber_snapshots")
            .select("mrr, revenue_28d, currency, fetched_at")
            .order("fetched_at", { ascending: false })
            .limit(1)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      isOwner
        ? supabase
            .from("financial_snapshots")
            .select(
              "period_start, period_end, total_income, total_expenses, net_profit, currency, fetched_at"
            )
            .eq("period_type", "current_fy")
            .order("fetched_at", { ascending: false })
            .limit(1)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      isOwner
        ? supabase
            .from("financial_snapshots")
            .select(
              "period_start, period_end, total_income, total_expenses, net_profit, currency, fetched_at"
            )
            .eq("period_type", "prior_fy")
            .order("fetched_at", { ascending: false })
            .limit(1)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      isOwner
        ? supabase
            .from("financial_snapshots")
            .select("period_start, period_end, total_income, currency, fetched_at")
            .eq("period_type", "all_time")
            .order("fetched_at", { ascending: false })
            .limit(1)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

  // The view types every column as nullable (Postgres/PostgREST can't
  // guarantee non-null on a view), but fetched_at is always populated in
  // practice — drop the handful of rows where it somehow isn't so the rest
  // of this file can work with a plain `string`.
  const counts = (countsRaw ?? []).filter(
    (row): row is typeof row & { fetched_at: string } => row.fetched_at !== null
  );
  const latest = counts[counts.length - 1];
  const latestRevenue = latestRevenueResult.data;
  const currentFySnapshot = currentFyResult.data;
  const priorFySnapshot = priorFyResult.data;
  const allTimeSnapshot = allTimeResult.data;

  // Find the snapshot closest to 7 days before the latest one, for the
  // period-over-period delta badges. Falls back to null (shown as "—")
  // until enough sync history has accumulated.
  let weekAgo: typeof latest | undefined;
  if (latest) {
    const target = new Date(latest.fetched_at).getTime() - 7 * 24 * 60 * 60 * 1000;
    let best: typeof latest | undefined;
    let bestDiff = Infinity;
    for (const row of counts) {
      const diff = Math.abs(new Date(row.fetched_at).getTime() - target);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = row;
      }
    }
    // Only use it if it's actually roughly a week old (within 2 days),
    // otherwise there isn't enough history yet to call it a "7 day" delta.
    if (best && best !== latest && bestDiff < 2 * 24 * 60 * 60 * 1000) {
      weekAgo = best;
    }
  }

  const netNewThisWeek =
    latest && weekAgo && latest.active_subscriptions !== null && weekAgo.active_subscriptions !== null
      ? latest.active_subscriptions - weekAgo.active_subscriptions
      : null;

  const metrics: OverviewMetric[] = latest
    ? [
        {
          label: "Subscriber count",
          value: formatNumber(latest.active_subscriptions),
          icon: "users",
          deltaPct:
            weekAgo && latest.active_subscriptions !== null && weekAgo.active_subscriptions !== null
              ? pctChange(latest.active_subscriptions, weekAgo.active_subscriptions)
              : null,
        },
        {
          label: "Revenue Cat",
          value: formatNumber(latest.revenuecat_active_subscriptions),
          icon: "revenuecat",
          deltaPct:
            weekAgo &&
            latest.revenuecat_active_subscriptions !== null &&
            weekAgo.revenuecat_active_subscriptions !== null
              ? pctChange(
                  latest.revenuecat_active_subscriptions,
                  weekAgo.revenuecat_active_subscriptions
                )
              : null,
        },
        {
          label: "Stripe",
          value: formatNumber(latest.stripe_active_subscriptions),
          icon: "stripe",
          deltaPct:
            weekAgo &&
            latest.stripe_active_subscriptions !== null &&
            weekAgo.stripe_active_subscriptions !== null
              ? pctChange(latest.stripe_active_subscriptions, weekAgo.stripe_active_subscriptions)
              : null,
        },
        {
          label: "New Subscribers (7d)",
          value:
            netNewThisWeek !== null
              ? `${netNewThisWeek >= 0 ? "+" : ""}${formatNumber(netNewThisWeek)}`
              : "—",
          icon: "new_subscribers",
          deltaPct: null,
        },
      ]
    : [];

  // Build a daily (last 7 calendar days, ending today) series by
  // forward-filling from the most recent snapshot known as of each day —
  // subscriber counts don't reset between syncs, they just carry forward.
  const today = startOfDay(new Date());
  const days = Array.from({ length: 7 }, (_, i) => subDays(today, 6 - i));

  const chartHistory: SubscriberHistoryPoint[] = days.map((d) => {
    const cutoff = new Date(d);
    cutoff.setHours(23, 59, 59, 999);
    let match: (typeof counts)[number] | undefined;
    for (const row of counts) {
      if (new Date(row.fetched_at).getTime() <= cutoff.getTime()) match = row;
      else break;
    }
    return {
      date: d.toISOString(),
      label: formatDay(d, "MMM d"),
      subscribers: match ? match.active_subscriptions : null,
    };
  });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          A snapshot of subscribers and revenue.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
          Subscribers
        </h2>
        {latest ? (
          <SubscriberOverviewClient metrics={metrics} history={chartHistory} />
        ) : (
          <EmptyStateCard message="No subscriber data yet. It will appear once the sync process runs." />
        )}
      </section>

      {isOwner && (
        <>
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Subscription Revenue
              <span className="ml-2 normal-case font-normal text-muted-foreground/70">
                (only visible to you)
              </span>
            </h2>
            {latestRevenue ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <StatCard
                  label="Revenue (28d)"
                  value={formatCurrency(latestRevenue.revenue_28d, latestRevenue.currency)}
                  icon={DollarSign}
                  hint={`As of ${formatDateTime(latestRevenue.fetched_at)}`}
                />
                <StatCard
                  label="MRR"
                  value={formatCurrency(latestRevenue.mrr, latestRevenue.currency)}
                  icon={TrendingUp}
                  hint={`As of ${formatDateTime(latestRevenue.fetched_at)}`}
                />
              </div>
            ) : (
              <EmptyStateCard message="No revenue data yet. It will appear once the sync process runs." />
            )}
          </section>

          {currentFySnapshot && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Annual Company Revenue
                <span className="ml-2 normal-case font-normal text-muted-foreground/70">
                  (FY to date: {formatDate(currentFySnapshot.period_start)} –{" "}
                  {formatDate(currentFySnapshot.period_end)})
                </span>
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <StatCard
                  label="Total income"
                  value={formatCurrency(
                    currentFySnapshot.total_income,
                    currentFySnapshot.currency
                  )}
                  icon={DollarSign}
                  hint={`${formatDateTime(currentFySnapshot.fetched_at)}`}
                />
                <StatCard
                  label="Net profit"
                  value={formatCurrency(
                    currentFySnapshot.net_profit,
                    currentFySnapshot.currency
                  )}
                  icon={Wallet}
                  hint={`${formatDateTime(currentFySnapshot.fetched_at)}`}
                />
              </div>
            </section>
          )}

          {priorFySnapshot && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Last Financial Year
                <span className="ml-2 normal-case font-normal text-muted-foreground/70">
                  ({formatDate(priorFySnapshot.period_start)} –{" "}
                  {formatDate(priorFySnapshot.period_end)})
                </span>
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <StatCard
                  label="Total income"
                  value={formatCurrency(
                    priorFySnapshot.total_income,
                    priorFySnapshot.currency
                  )}
                  icon={History}
                  hint="What we're aiming to match and beat this FY"
                />
                <StatCard
                  label="Net profit"
                  value={formatCurrency(
                    priorFySnapshot.net_profit,
                    priorFySnapshot.currency
                  )}
                  icon={History}
                  hint="What we're aiming to match and beat this FY"
                />
              </div>
            </section>
          )}

          {allTimeSnapshot && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                All Time Revenue
                <span className="ml-2 normal-case font-normal text-muted-foreground/70">
                  (since {formatDate(allTimeSnapshot.period_start)})
                </span>
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <StatCard
                  label="Total revenue"
                  value={formatCurrency(
                    allTimeSnapshot.total_income,
                    allTimeSnapshot.currency
                  )}
                  icon={Landmark}
                  hint={`As of ${formatDateTime(allTimeSnapshot.fetched_at)}`}
                />
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function EmptyStateCard({ message }: { message: string }) {
  return (
    <Card className="border-dashed">
      <CardContent className="py-8 text-center text-sm text-muted-foreground">
        {message}
      </CardContent>
    </Card>
  );
}
