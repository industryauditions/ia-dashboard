"use client";

import { cn } from "@/lib/utils";

export interface TaskChecklistValues {
  grid_prepped: boolean | null;
  story_prepped: boolean | null;
  email_prepped: boolean | null;
  notification_prepped: boolean | null;
}

const TASKS: { key: keyof TaskChecklistValues; label: string; title: string }[] = [
  { key: "grid_prepped", label: "Post", title: "Post asset created" },
  { key: "story_prepped", label: "Story", title: "Story asset created" },
  { key: "email_prepped", label: "Email", title: "Email actioned" },
  { key: "notification_prepped", label: "Notif", title: "Notification sent" },
];

/**
 * Independent Post / Story / Email / Notification toggles — these can all
 * be true at once (unlike the single Posted/Not Posted status pill), so
 * they're their own small checklist rather than a status control.
 */
export function TaskChecklist({
  values,
  onToggle,
  stopClickPropagation,
}: {
  values: TaskChecklistValues;
  onToggle: (key: keyof TaskChecklistValues, next: boolean) => void;
  /** Set true when rendered inside a clickable table row, so toggling a
   * checkbox doesn't also trigger the row's own click handler. */
  stopClickPropagation?: boolean;
}) {
  return (
    <div className="flex items-center gap-1">
      {TASKS.map((t) => {
        const checked = !!values[t.key];
        return (
          <button
            key={t.key}
            type="button"
            title={t.title}
            aria-pressed={checked}
            onClick={(e) => {
              if (stopClickPropagation) e.stopPropagation();
              onToggle(t.key, !checked);
            }}
            className={cn(
              "rounded border px-1.5 py-0.5 text-[10px] font-medium leading-tight transition-colors",
              checked
                ? "border-emerald-600 bg-emerald-600 text-white"
                : "border-muted-foreground/30 text-muted-foreground hover:border-muted-foreground/60"
            )}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
