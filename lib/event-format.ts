export const EVENT_TYPES = ["convention", "workshop"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  convention: "Convention",
  workshop: "Workshop",
};

function parseDateOnly(value: string | null | undefined): Date | null {
  if (!value) return null;
  const d = new Date(`${value}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Builds a human date_text like "Sep 19, 2026" or "Sep 19 – 21, 2026". */
export function formatEventDateRange(
  start: string | null | undefined,
  end: string | null | undefined
): string {
  const s = parseDateOnly(start);
  if (!s) return "";
  const e = parseDateOnly(end);
  if (!e || e.getTime() === s.getTime()) {
    return s.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }
  const sameMonth = s.getFullYear() === e.getFullYear() && s.getMonth() === e.getMonth();
  const startPart = s.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const endPart = sameMonth
    ? e.toLocaleDateString("en-US", { day: "numeric", year: "numeric" })
    : e.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  return `${startPart} – ${endPart}`;
}
