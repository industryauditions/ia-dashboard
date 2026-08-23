"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2, X, Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/types";

type AgendaItem = Tables<"event_sessions">;

function displayLine(item: AgendaItem): string {
  if (item.line_text) return item.line_text;
  const parts = [item.time_slot, item.attendee_org].filter(Boolean);
  return parts.length ? parts.join(" — ") : "Untitled line";
}

export function EventAgenda({
  eventId,
  initialItems,
}: {
  eventId: string;
  initialItems: AgendaItem[];
}) {
  const [items, setItems] = useState<AgendaItem[]>(initialItems);
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleAdd() {
    const text = draft.trim();
    if (!text) return;
    setAdding(true);
    setError(null);
    const supabase = createClient();
    const { data, error } = await supabase
      .from("event_sessions")
      .insert({
        event_id: eventId,
        line_text: text,
        sort_order: Date.now(),
      })
      .select("id, event_id, time_slot, attendee_org, confirmed, line_text, sort_order")
      .single();
    setAdding(false);
    if (error || !data) {
      setError(error?.message ?? "Failed to add line.");
      return;
    }
    setItems((prev) => [...prev, data]);
    setDraft("");
  }

  function startEdit(item: AgendaItem) {
    setEditingId(item.id);
    setEditDraft(displayLine(item));
    setConfirmingDeleteId(null);
  }

  async function handleSaveEdit(id: string) {
    const text = editDraft.trim();
    if (!text) return;
    setSavingEdit(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("event_sessions")
      .update({ line_text: text })
      .eq("id", id);
    setSavingEdit(false);
    if (error) {
      setError(error.message);
      return;
    }
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, line_text: text } : it)));
    setEditingId(null);
    setEditDraft("");
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    const supabase = createClient();
    const { error } = await supabase.from("event_sessions").delete().eq("id", id);
    setDeletingId(null);
    if (error) {
      setError(error.message);
      return;
    }
    setItems((prev) => prev.filter((it) => it.id !== id));
    setConfirmingDeleteId(null);
  }

  const sorted = [...items].sort((a, b) => {
    const sa = a.sort_order ?? 0;
    const sb = b.sort_order ?? 0;
    return sa - sb;
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Input
          placeholder="e.g. 10AM Exhibition Opens"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleAdd();
            }
          }}
        />
        <Button size="sm" onClick={handleAdd} disabled={adding || !draft.trim()}>
          <Plus className="mr-1 h-4 w-4" />
          {adding ? "Adding…" : "Add"}
        </Button>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}

      {sorted.length > 0 ? (
        <div className="space-y-2">
          {sorted.map((item) => (
            <div key={item.id} className="rounded-md border p-3 text-sm">
              {editingId === item.id ? (
                <div className="flex items-center gap-2">
                  <Input
                    value={editDraft}
                    onChange={(e) => setEditDraft(e.target.value)}
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleSaveEdit(item.id);
                      }
                    }}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0"
                    onClick={() => setEditingId(null)}
                    disabled={savingEdit}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    className="h-8 w-8 shrink-0"
                    onClick={() => handleSaveEdit(item.id)}
                    disabled={savingEdit || !editDraft.trim()}
                  >
                    <Check className="h-4 w-4" />
                  </Button>
                </div>
              ) : confirmingDeleteId === item.id ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">Delete this line?</span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmingDeleteId(null)}
                      disabled={deletingId === item.id}
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleDelete(item.id)}
                      disabled={deletingId === item.id}
                    >
                      {deletingId === item.id ? "Deleting…" : "Confirm delete"}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate">{displayLine(item)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {!item.line_text && item.confirmed !== null && (
                      <Badge variant={item.confirmed ? "success" : "outline"} className="mr-1">
                        {item.confirmed ? "Confirmed" : "Tentative"}
                      </Badge>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-muted-foreground"
                      onClick={() => startEdit(item)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-muted-foreground hover:text-destructive"
                      onClick={() => setConfirmingDeleteId(item.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No agenda items yet.</p>
      )}
    </div>
  );
}
