import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/card";
import { AddEventDialog } from "@/components/events/add-event-dialog";
import { EventsView } from "@/components/events/events-view";

export const dynamic = "force-dynamic";

export default async function EventsPage() {
  const supabase = createClient();
  const { data: events } = await supabase
    .from("events")
    .select("*")
    .order("start_date", { ascending: true, nullsFirst: false });

  const all = events ?? [];

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Events</h1>
          <p className="text-sm text-muted-foreground">
            Upcoming and past Industry Auditions events.
          </p>
        </div>
        <AddEventDialog />
      </div>

      {all.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            No events yet. Use the + button above to add one.
          </CardContent>
        </Card>
      ) : (
        <EventsView events={all} />
      )}
    </div>
  );
}
