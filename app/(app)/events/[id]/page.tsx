import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EventDetailsEditor } from "@/components/events/event-details-editor";
import { EventAgenda } from "@/components/events/event-agenda";
import { NotesPanel, type NoteRow } from "@/components/notes/notes-panel";
import { EVENT_TYPE_LABELS, type EventType } from "@/lib/event-format";

export const dynamic = "force-dynamic";

export default async function EventDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const supabase = createClient();

  const [{ data: event }, { data: sessions }, { data: notesRaw }] = await Promise.all([
    supabase.from("events").select("*").eq("id", params.id).single(),
    supabase
      .from("event_sessions")
      .select("id, event_id, time_slot, attendee_org, confirmed, line_text, sort_order")
      .eq("event_id", params.id),
    supabase
      .from("event_notes")
      .select("id, note, created_at, author_id, profiles(display_name, email)")
      .eq("event_id", params.id)
      .order("created_at", { ascending: false }),
  ]);

  if (!event) {
    notFound();
  }

  const notes: NoteRow[] = (notesRaw ?? []).map((n) => {
    const profile = (
      n as unknown as {
        profiles?: { display_name: string | null; email: string } | null;
      }
    ).profiles;
    return {
      id: n.id,
      note: n.note,
      created_at: n.created_at,
      author_id: n.author_id,
      author_label: profile?.display_name || profile?.email || null,
    };
  });

  const typeLabel = EVENT_TYPE_LABELS[(event.event_type as EventType) || "convention"];

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/events"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Events
        </Link>
        <div className="mt-2 flex items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{event.title}</h1>
          <Badge variant="secondary">{typeLabel}</Badge>
          {event.confirmed ? (
            <Badge variant="success">Confirmed</Badge>
          ) : (
            <Badge variant="outline">Tentative</Badge>
          )}
          {event.event_type === "workshop" && event.booked && (
            <Badge variant="success">Booked</Badge>
          )}
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {event.date_text}
          {event.city ? ` · ${event.city}` : ""}
          {event.venue ? ` · ${event.venue}` : ""}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Event details</CardTitle>
          </CardHeader>
          <CardContent>
            <EventDetailsEditor event={event} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Agenda</CardTitle>
          </CardHeader>
          <CardContent>
            <EventAgenda eventId={event.id} initialItems={sessions ?? []} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Notes</CardTitle>
        </CardHeader>
        <CardContent>
          <NotesPanel
            table="event_notes"
            parentIdField="event_id"
            parentId={event.id}
            initialNotes={notes}
          />
        </CardContent>
      </Card>
    </div>
  );
}
