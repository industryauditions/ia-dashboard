"use client";

import { useMemo, useState } from "react";

import { EventCard } from "@/components/events/event-card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EVENT_TYPES, EVENT_TYPE_LABELS, type EventType } from "@/lib/event-format";
import type { Tables } from "@/lib/supabase/types";

function bucketEvent(event: Tables<"events">): "upcoming" | "past" {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dateStr = event.end_date || event.start_date;
  const parsed = dateStr ? new Date(dateStr + "T00:00:00") : new Date(event.created_at);
  if (Number.isNaN(parsed.getTime())) return "upcoming";
  return parsed >= today ? "upcoming" : "past";
}

export function EventsView({ events }: { events: Tables<"events">[] }) {
  const [filter, setFilter] = useState<string>("all");

  const filtered = useMemo(() => {
    if (filter === "all") return events;
    return events.filter((e) => (e.event_type || "convention") === filter);
  }, [events, filter]);

  const upcoming = filtered.filter((e) => bucketEvent(e) === "upcoming");
  const past = filtered.filter((e) => bucketEvent(e) === "past");

  return (
    <div className="space-y-6">
      <Tabs value={filter} onValueChange={setFilter}>
        <TabsList className="flex h-auto flex-wrap justify-start gap-1 bg-transparent p-0">
          <TabsTrigger
            value="all"
            className="data-[state=active]:bg-secondary data-[state=active]:shadow-none bg-muted"
          >
            All ({events.length})
          </TabsTrigger>
          {EVENT_TYPES.map((type: EventType) => {
            const count = events.filter((e) => (e.event_type || "convention") === type).length;
            return (
              <TabsTrigger
                key={type}
                value={type}
                className="data-[state=active]:bg-secondary data-[state=active]:shadow-none bg-muted"
              >
                {EVENT_TYPE_LABELS[type]}s ({count})
              </TabsTrigger>
            );
          })}
        </TabsList>
      </Tabs>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
          Upcoming ({upcoming.length})
        </h2>
        {upcoming.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {upcoming.map((e) => (
              <EventCard key={e.id} event={e} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No upcoming events.</p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
          Past ({past.length})
        </h2>
        {past.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {past.map((e) => (
              <EventCard key={e.id} event={e} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No past events.</p>
        )}
      </section>
    </div>
  );
}
