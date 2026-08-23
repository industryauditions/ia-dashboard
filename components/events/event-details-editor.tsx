"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { CalendarIcon, Check, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { formatEventDateRange } from "@/lib/event-format";
import type { Tables } from "@/lib/supabase/types";

function parseDateOnly(value: string | null): Date | undefined {
  if (!value) return undefined;
  const d = new Date(`${value}T00:00:00`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function DatePickerField({
  label,
  date,
  onChange,
}: {
  label: string;
  date: Date | undefined;
  onChange: (d: Date | undefined) => void;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Popover>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            className={cn(
              "w-full justify-start text-left font-normal",
              !date && "text-muted-foreground"
            )}
          >
            <CalendarIcon className="mr-2 h-4 w-4" />
            {date ? format(date, "PPP") : "No date set"}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0">
          <Calendar mode="single" selected={date} onSelect={onChange} initialFocus />
        </PopoverContent>
      </Popover>
    </div>
  );
}

export function EventDetailsEditor({ event }: { event: Tables<"events"> }) {
  const router = useRouter();
  const isConvention = event.event_type !== "workshop";

  const [title, setTitle] = useState(event.title);
  const [confirmed, setConfirmed] = useState(event.confirmed);
  const [startDate, setStartDate] = useState<Date | undefined>(parseDateOnly(event.start_date));
  const [endDate, setEndDate] = useState<Date | undefined>(parseDateOnly(event.end_date));
  const [city, setCity] = useState(event.city ?? "");
  const [studio, setStudio] = useState(event.studio ?? "");
  const [booked, setBooked] = useState(event.booked);
  const [venue, setVenue] = useState(event.venue ?? "");
  const [ticketPrice, setTicketPrice] = useState(event.ticket_price ?? "");
  const [ticketsOnSaleText, setTicketsOnSaleText] = useState(event.tickets_on_sale_text ?? "");
  const [bookingNotes, setBookingNotes] = useState(event.booking_notes ?? "");
  const [notes, setNotes] = useState(event.notes ?? "");

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleSave() {
    if (!title.trim()) {
      setError("Name is required.");
      return;
    }
    setSaving(true);
    setError(null);
    const supabase = createClient();

    const start = startDate ? format(startDate, "yyyy-MM-dd") : null;
    const end = isConvention ? (endDate ? format(endDate, "yyyy-MM-dd") : start) : start;

    const { error } = await supabase
      .from("events")
      .update({
        title: title.trim(),
        confirmed,
        start_date: start,
        end_date: end,
        date_text: formatEventDateRange(start, end) || event.date_text,
        city: isConvention ? null : city.trim() || null,
        studio: isConvention ? null : studio.trim() || null,
        booked: isConvention ? false : booked,
        venue: venue.trim() || null,
        ticket_price: ticketPrice.trim() || null,
        tickets_on_sale_text: ticketsOnSaleText.trim() || null,
        booking_notes: bookingNotes.trim() || null,
        notes: notes.trim() || null,
      })
      .eq("id", event.id);
    setSaving(false);
    if (error) {
      setError(error.message);
      return;
    }
    setSaved(true);
    router.refresh();
    setTimeout(() => setSaved(false), 2000);
  }

  async function handleDelete() {
    setDeleting(true);
    const supabase = createClient();
    const { error } = await supabase.from("events").delete().eq("id", event.id);
    setDeleting(false);
    if (error) {
      setError(error.message);
      return;
    }
    router.push("/events");
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="event-title">Name</Label>
          <Input id="event-title" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>

        {isConvention ? (
          <>
            <DatePickerField label="Start date" date={startDate} onChange={setStartDate} />
            <DatePickerField label="End date" date={endDate} onChange={setEndDate} />
          </>
        ) : (
          <>
            <div className="space-y-2">
              <Label htmlFor="event-city">City</Label>
              <Input id="event-city" value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
            <DatePickerField label="Date" date={startDate} onChange={setStartDate} />
            <div className="space-y-2">
              <Label htmlFor="event-studio">Studio</Label>
              <Input
                id="event-studio"
                value={studio}
                onChange={(e) => setStudio(e.target.value)}
              />
            </div>
            <div className="flex items-center justify-between rounded-md border p-3">
              <span className="text-sm font-medium">Booked</span>
              <button
                type="button"
                role="switch"
                aria-checked={booked}
                onClick={() => setBooked((v) => !v)}
                className={cn(
                  "relative h-6 w-11 shrink-0 rounded-full transition-colors",
                  booked ? "bg-emerald-600" : "bg-muted"
                )}
              >
                <span
                  className={cn(
                    "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform",
                    booked ? "translate-x-5" : "translate-x-0.5"
                  )}
                />
              </button>
            </div>
          </>
        )}

        <div className="space-y-2">
          <Label htmlFor="event-venue">Venue</Label>
          <Input id="event-venue" value={venue} onChange={(e) => setVenue(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="event-ticket-price">Ticket price</Label>
          <Input
            id="event-ticket-price"
            value={ticketPrice}
            onChange={(e) => setTicketPrice(e.target.value)}
          />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="event-tickets-on-sale">Tickets on sale</Label>
          <Input
            id="event-tickets-on-sale"
            value={ticketsOnSaleText}
            onChange={(e) => setTicketsOnSaleText(e.target.value)}
          />
        </div>
        <div className="flex items-center justify-between rounded-md border p-3 sm:col-span-2">
          <span className="text-sm font-medium">Confirmed</span>
          <button
            type="button"
            role="switch"
            aria-checked={confirmed}
            onClick={() => setConfirmed((v) => !v)}
            className={cn(
              "relative h-6 w-11 shrink-0 rounded-full transition-colors",
              confirmed ? "bg-emerald-600" : "bg-muted"
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform",
                confirmed ? "translate-x-5" : "translate-x-0.5"
              )}
            />
          </button>
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="event-booking-notes">Booking notes</Label>
          <Textarea
            id="event-booking-notes"
            rows={3}
            value={bookingNotes}
            onChange={(e) => setBookingNotes(e.target.value)}
          />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="event-notes">Notes</Label>
          <Textarea
            id="event-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </div>

      <div className="flex items-center gap-3">
        {error && <span className="text-xs text-destructive">{error}</span>}
        {saved && (
          <span className="flex items-center gap-1 text-xs text-emerald-600">
            <Check className="h-3.5 w-3.5" /> Saved
          </span>
        )}
        <Button size="sm" className="ml-auto" onClick={handleSave} disabled={saving}>
          {saving ? "Saving…" : "Save changes"}
        </Button>
      </div>

      <div className="border-t pt-4">
        {!confirmingDelete ? (
          <Button
            variant="outline"
            size="sm"
            className="text-destructive hover:text-destructive"
            onClick={() => setConfirmingDelete(true)}
          >
            <Trash2 className="mr-1.5 h-4 w-4" />
            Delete event
          </Button>
        ) : (
          <div className="flex items-center justify-end gap-2">
            <span className="mr-auto whitespace-nowrap text-xs text-muted-foreground">
              Delete {event.title}? This can&apos;t be undone.
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConfirmingDelete(false)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button variant="destructive" size="sm" onClick={handleDelete} disabled={deleting}>
              {deleting ? "Deleting…" : "Confirm delete"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
