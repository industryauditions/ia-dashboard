"use client";

import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/format";
import {
  ScheduleItemDialog,
  type PartnerOption,
} from "@/components/annual-partners/schedule-item-dialog";
import type { PostScheduleRow } from "@/components/annual-partners/post-schedule-table";

// Stable color per package number, so e.g. "2025/2026" is always the same
// color for a given partner and "2026/2027" is always a different one —
// cycles if a partner somehow reaches a 6th+ package.
const PACKAGE_COLORS = [
  "border-sky-200 bg-sky-50 text-sky-700",
  "border-violet-200 bg-violet-50 text-violet-700",
  "border-amber-200 bg-amber-50 text-amber-700",
  "border-emerald-200 bg-emerald-50 text-emerald-700",
  "border-rose-200 bg-rose-50 text-rose-700",
];

function packageColorClass(packageNumber: number | null | undefined): string {
  if (!packageNumber || packageNumber < 1) {
    return "border-muted-foreground/20 bg-muted/40 text-muted-foreground";
  }
  return PACKAGE_COLORS[(packageNumber - 1) % PACKAGE_COLORS.length];
}

export function PartnerScheduleList({
  rows,
  partners,
  fallbackName,
}: {
  rows: PostScheduleRow[];
  partners: PartnerOption[];
  fallbackName: string;
}) {
  const [editingRow, setEditingRow] = useState<PostScheduleRow | null>(null);

  if (rows.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No post schedule entries for this partner yet.
      </p>
    );
  }

  return (
    <>
      <div className="space-y-3">
        {rows.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setEditingRow(s)}
            className="flex w-full items-center justify-between gap-3 rounded-md border p-3 text-left text-sm transition-colors hover:bg-muted/50"
          >
            <div className="min-w-0">
              <p className="truncate font-medium">{s.raw_company_text || fallbackName}</p>
              <p className="truncate text-xs text-muted-foreground">
                {[
                  s.audition_date_text ? formatDate(s.audition_date_text) : null,
                  s.country,
                ]
                  .filter(Boolean)
                  .join(" · ") || "No schedule details"}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {s.package_label && (
                <span
                  className={`rounded border px-1.5 py-0.5 text-[10px] font-medium leading-tight ${packageColorClass(
                    s.package_number
                  )}`}
                >
                  {s.package_label}
                </span>
              )}
              {s.is_posted ? (
                <Badge variant="success" className="shrink-0">
                  Posted
                </Badge>
              ) : (
                <Badge variant="outline" className="shrink-0">
                  Not posted
                </Badge>
              )}
            </div>
          </button>
        ))}
      </div>

      {editingRow && (
        <ScheduleItemDialog
          mode="edit"
          partners={partners}
          row={editingRow}
          open={!!editingRow}
          onOpenChange={(o) => {
            if (!o) setEditingRow(null);
          }}
        />
      )}
    </>
  );
}
