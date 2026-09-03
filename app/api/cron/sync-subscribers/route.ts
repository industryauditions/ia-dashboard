import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

/**
 * Daily subscriber snapshot sync.
 *
 * Triggered by Vercel Cron (see vercel.json) once a day. Pulls the active
 * subscription count from Stripe and the overview metrics (active
 * subscriptions, MRR, trailing-28-day revenue) from RevenueCat, then writes
 * one row to subscriber_snapshots so the dashboard's "Last 7 days" chart has
 * real daily data to plot instead of a flat forward-filled line.
 *
 * Uses the Supabase service role key (server-only, never sent to the
 * browser) because this route has no logged-in user session and the table's
 * write policies are scoped to `auth.uid() is not null`.
 */

type StripeSubscriptionListResponse = {
  data: { id: string }[];
  has_more: boolean;
};

async function countStripeActiveSubscriptions(secretKey: string): Promise<number> {
  let total = 0;
  let startingAfter: string | undefined;

  for (;;) {
    const url = new URL("https://api.stripe.com/v1/subscriptions");
    url.searchParams.set("status", "active");
    url.searchParams.set("limit", "100");
    if (startingAfter) url.searchParams.set("starting_after", startingAfter);

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${secretKey}` },
    });
    if (!res.ok) {
      throw new Error(`Stripe request failed (${res.status}): ${await res.text()}`);
    }
    const page = (await res.json()) as StripeSubscriptionListResponse;
    total += page.data.length;

    if (!page.has_more || page.data.length === 0) break;
    startingAfter = page.data[page.data.length - 1].id;
  }

  return total;
}

type RevenueCatOverviewResponse = {
  metrics: { id: string; value: number }[];
};

async function getRevenueCatOverview(secretKey: string, projectId: string, currency: string) {
  const res = await fetch(
    `https://api.revenuecat.com/v2/projects/${projectId}/metrics/overview?currency=${currency}`,
    { headers: { Authorization: `Bearer ${secretKey}` } }
  );
  if (!res.ok) {
    throw new Error(`RevenueCat request failed (${res.status}): ${await res.text()}`);
  }
  const data = (await res.json()) as RevenueCatOverviewResponse;
  const metric = (id: string) => data.metrics.find((m) => m.id === id)?.value ?? null;

  return {
    activeSubscriptions: metric("active_subscriptions") ?? 0,
    mrr: metric("mrr") ?? 0,
    revenue28d: metric("revenue"),
  };
}

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const revenueCatKey = process.env.REVENUECAT_SECRET_KEY;
  const revenueCatProjectId = process.env.REVENUECAT_PROJECT_ID;
  const currency = process.env.SUBSCRIBER_SYNC_CURRENCY || "AUD";
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  const missing = [
    !stripeKey && "STRIPE_SECRET_KEY",
    !revenueCatKey && "REVENUECAT_SECRET_KEY",
    !revenueCatProjectId && "REVENUECAT_PROJECT_ID",
    !supabaseUrl && "NEXT_PUBLIC_SUPABASE_URL",
    !serviceRoleKey && "SUPABASE_SERVICE_ROLE_KEY",
  ].filter(Boolean);
  if (missing.length > 0) {
    return NextResponse.json(
      { error: `Missing required env vars: ${missing.join(", ")}` },
      { status: 500 }
    );
  }

  try {
    const [stripeActive, revenueCat] = await Promise.all([
      countStripeActiveSubscriptions(stripeKey!),
      getRevenueCatOverview(revenueCatKey!, revenueCatProjectId!, currency),
    ]);

    const activeTotal = revenueCat.activeSubscriptions + stripeActive;

    const supabase = createClient<Database>(supabaseUrl!, serviceRoleKey!);
    const { error } = await supabase.from("subscriber_snapshots").insert({
      active_subscriptions: activeTotal,
      revenuecat_active_subscriptions: revenueCat.activeSubscriptions,
      stripe_active_subscriptions: stripeActive,
      mrr: revenueCat.mrr,
      revenue_28d: revenueCat.revenue28d,
      currency,
      source: "revenuecat+stripe (daily cron)",
    });

    if (error) throw error;

    return NextResponse.json({
      ok: true,
      active_subscriptions: activeTotal,
      revenuecat_active_subscriptions: revenueCat.activeSubscriptions,
      stripe_active_subscriptions: stripeActive,
      mrr: revenueCat.mrr,
      revenue_28d: revenueCat.revenue28d,
    });
  } catch (err) {
    console.error("subscriber sync failed", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}
