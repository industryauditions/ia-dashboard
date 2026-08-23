import Link from "next/link";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EVENT_TYPE_LABELS, type EventType } from "@/lib/event-format";
import type { Tables } from "@/lib/supabase/types";

export function EventCard({ event }: { event: Tables<"events"> }) {
  const isWorkshop = event.event_type === "workshop";
  const typeLabel = EVENT_TYPE_LABELS[(event.event_type as EventType) || "convention"];

  return (
    <Link href={`/events/${event.id}`}>
      <Card className="h-full transition-shadow hover:shadow-md">
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between gap-2">
            <CardTitle className="text-base">{event.title}</CardTitle>
            <div className="flex shrink-0 flex-col items-end gap-1">
              {event.confirmed ? (
                <Badge variant="success">Confirmed</Badge>
              ) : (
                <Badge variant="outline">Tentative</Badge>
              )}
              {isWorkshop && event.booked && <Badge variant="success">Booked</Badge>}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-1">
          <div className="flex items-center gap-1.5">
            <Badge variant="secondary" className="text-[10px]">
              {typeLabel}
            </Badge>
            <p className="text-sm text-muted-foreground">{event.date_text}</p>
          </div>
          {isWorkshop && event.city && (
            <p className="text-sm text-muted-foreground">{event.city}</p>
          )}
          {isWorkshop && event.studio && (
            <p className="text-sm text-muted-foreground">{event.studio}</p>
          )}
          {!isWorkshop && event.venue && (
            <p className="text-sm text-muted-foreground">{event.venue}</p>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}
