"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { CalendarIcon, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { formatEventDateRange, type EventType } from "@/lib/event-format";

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

export function AddEventDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [eventType, setEventType] = useState<EventType>("convention");

  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState<Date | undefined>(undefined);
  const [endDate, setEndDate] = useState<Date | undefined>(undefined);
  const [city, setCity] = useState("");
  const [studio, setStudio] = useState("");
  const [booked, setBooked] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function resetForm() {
    setEventType("convention");
    setName("");
    setStartDate(undefined);
    setEndDate(undefined);
    setCity("");
    setStudio("");
    setBooked(false);
    setError(null);
  }

  async function handleSubmit() {
    if (!name.trim()) {
      setError("Name is required.");
      return;
    }
    if (!startDate) {
      setError("Date is required.");
      return;
    }
    setSubmitting(true);
    setError(null);
    const supabase = createClient();

    const isConvention = eventType === "convention";
    const start = format(startDate, "yyyy-MM-dd");
    const end = isConvention ? (endDate ? format(endDate, "yyyy-MM-dd") : start) : start;

    const { data, error } = await supabase
      .from("events")
      .insert({
        title: name.trim(),
        event_type: eventType,
        start_date: start,
        end_date: end,
        date_text: formatEventDateRange(start, end),
        city: isConvention ? null : city.trim() || null,
        studio: isConvention ? null : studio.trim() || null,
        booked: isConvention ? false : booked,
        confirmed: false,
      })
      .select("id")
      .single();

    setSubmitting(false);
    if (error || !data) {
      setError(error?.message ?? "Failed to create event.");
      return;
    }
    setOpen(false);
    resetForm();
    router.push(`/events/${data.id}`);
    router.refresh();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) resetForm();
      }}
    >
      <DialogTrigger asChild>
        <Button size="icon" aria-label="Add event">
          <Plus className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add event</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <Tabs value={eventType} onValueChange={(v) => setEventType(v as EventType)}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="convention">Convention</TabsTrigger>
              <TabsTrigger value="workshop">Workshop</TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="space-y-2">
            <Label htmlFor="event-name">Name *</Label>
            <Input id="event-name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>

          {eventType === "convention" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <DatePickerField label="Start date *" date={startDate} onChange={setStartDate} />
              <DatePickerField label="End date" date={endDate} onChange={setEndDate} />
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="event-city">City</Label>
                  <Input id="event-city" value={city} onChange={(e) => setCity(e.target.value)} />
                </div>
                <DatePickerField label="Date *" date={startDate} onChange={setStartDate} />
              </div>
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
            </div>
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting ? "Adding…" : "Add event"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
