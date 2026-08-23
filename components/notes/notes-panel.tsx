"use client";

import { useState } from "react";
import { Pencil, Trash2, X, Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useCurrentUser } from "@/components/providers/role-provider";
import { createClient } from "@/lib/supabase/client";
import { formatDateTime } from "@/lib/format";

export interface NoteRow {
  id: string;
  note: string;
  created_at: string;
  author_id: string | null;
  author_label?: string | null;
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function NotesPanel({
  table,
  parentIdField,
  parentId,
  initialNotes,
}: {
  table:
    | "partner_notes"
    | "featured_talent_notes"
    | "industry_partner_notes"
    | "training_partner_notes"
    | "event_notes";
  parentIdField:
    | "partner_id"
    | "talent_id"
    | "industry_partner_id"
    | "training_partner_id"
    | "event_id";
  parentId: string;
  initialNotes: NoteRow[];
}) {
  const user = useCurrentUser();
  const [notes, setNotes] = useState<NoteRow[]>(initialNotes);
  const [draft, setDraft] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleAddNote() {
    const text = draft.trim();
    if (!text) return;
    setSubmitting(true);
    setError(null);
    const supabase = createClient();
    const { data, error } = await supabase
      .from(table)
      .insert({
        note: text,
        author_id: user.id,
        [parentIdField]: parentId,
      } as never)
      .select("id, note, created_at, author_id")
      .single();
    setSubmitting(false);
    if (error || !data) {
      setError(error?.message ?? "Failed to add note.");
      return;
    }
    setNotes((prev) => [
      {
        id: data.id,
        note: data.note,
        created_at: data.created_at,
        author_id: data.author_id,
        author_label: user.displayName || user.email,
      },
      ...prev,
    ]);
    setDraft("");
  }

  function startEdit(n: NoteRow) {
    setEditingId(n.id);
    setEditDraft(n.note);
    setConfirmingDeleteId(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditDraft("");
  }

  async function handleSaveEdit(id: string) {
    const text = editDraft.trim();
    if (!text) return;
    setSavingEdit(true);
    const supabase = createClient();
    const { error } = await supabase
      .from(table)
      .update({ note: text } as never)
      .eq("id", id);
    setSavingEdit(false);
    if (error) {
      setError(error.message);
      return;
    }
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, note: text } : n)));
    setEditingId(null);
    setEditDraft("");
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    const supabase = createClient();
    const { error } = await supabase.from(table).delete().eq("id", id);
    setDeletingId(null);
    if (error) {
      setError(error.message);
      return;
    }
    setNotes((prev) => prev.filter((n) => n.id !== id));
    setConfirmingDeleteId(null);
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Textarea
          placeholder="Add a note…"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={3}
        />
        <div className="flex items-center justify-between">
          {error && <p className="text-xs text-destructive">{error}</p>}
          <Button
            size="sm"
            className="ml-auto"
            disabled={submitting || !draft.trim()}
            onClick={handleAddNote}
          >
            {submitting ? "Adding…" : "Add note"}
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        {notes.length === 0 && (
          <p className="text-sm text-muted-foreground">No notes yet.</p>
        )}
        {notes.map((n) => (
          <div key={n.id} className="flex gap-3 rounded-md border p-3">
            <Avatar className="h-7 w-7 shrink-0">
              <AvatarFallback className="text-[10px]">
                {initials(n.author_label || "?")}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-medium">
                  {n.author_label || "Unknown"}
                </span>
                <span className="text-[11px] text-muted-foreground shrink-0">
                  {formatDateTime(n.created_at)}
                </span>
              </div>

              {editingId === n.id ? (
                <div className="mt-1.5 space-y-2">
                  <Textarea
                    value={editDraft}
                    onChange={(e) => setEditDraft(e.target.value)}
                    rows={3}
                    autoFocus
                  />
                  <div className="flex items-center justify-end gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={cancelEdit}
                      disabled={savingEdit}
                    >
                      <X className="mr-1 h-3.5 w-3.5" />
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => handleSaveEdit(n.id)}
                      disabled={savingEdit || !editDraft.trim()}
                    >
                      <Check className="mr-1 h-3.5 w-3.5" />
                      {savingEdit ? "Saving…" : "Save"}
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <p className="mt-1 whitespace-pre-wrap text-sm">{n.note}</p>
                  {confirmingDeleteId === n.id ? (
                    <div className="mt-1.5 flex items-center justify-end gap-2">
                      <span className="mr-auto text-[11px] text-muted-foreground">
                        Delete this note?
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmingDeleteId(null)}
                        disabled={deletingId === n.id}
                      >
                        Cancel
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => handleDelete(n.id)}
                        disabled={deletingId === n.id}
                      >
                        {deletingId === n.id ? "Deleting…" : "Confirm delete"}
                      </Button>
                    </div>
                  ) : (
                    <div className="mt-1.5 flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-[11px] text-muted-foreground"
                        onClick={() => startEdit(n)}
                      >
                        <Pencil className="mr-1 h-3 w-3" />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-[11px] text-muted-foreground hover:text-destructive"
                        onClick={() => setConfirmingDeleteId(n.id)}
                      >
                        <Trash2 className="mr-1 h-3 w-3" />
                        Delete
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
