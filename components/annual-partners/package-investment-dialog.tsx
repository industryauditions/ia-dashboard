"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { CalendarIcon, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { Tables } from "@/lib/supabase/types";

type Investment = Tables<"package_investments">;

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

export function PackageInvestmentDialog({
  mode,
  partnerId,
  investment,
  open,
  onOpenChange,
}: {
  mode: "create" | "edit";
  partnerId: string;
  investment?: Investment;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const router = useRouter();
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = open !== undefined;
  const dialogOpen = isControlled ? open : internalOpen;
  const setDialogOpen = isControlled ? onOpenChange! : setInternalOpen;

  const [packageName, setPackageName] = useState(investment?.package_name ?? "");
  const [numAuditions, setNumAuditions] = useState(
    investment?.num_auditions !== null && investment?.num_auditions !== undefined
      ? String(investment.num_auditions)
      : ""
  );
  const [startDate, setStartDate] = useState<Date | undefined>(
    parseDateOnly(investment?.start_date ?? null)
  );
  const [endDate, setEndDate] = useState<Date | undefined>(
    parseDateOnly(investment?.end_date ?? null)
  );
  const [totalPrice, setTotalPrice] = useState(
    investment?.total_price_usd !== null && investment?.total_price_usd !== undefined
      ? String(investment.total_price_usd)
      : ""
  );
  const [perAuditionPrice, setPerAuditionPrice] = useState(
    investment?.price_per_audition_usd !== null &&
      investment?.price_per_audition_usd !== undefined
      ? String(investment.price_per_audition_usd)
      : ""
  );
  const [paymentReceivedDate, setPaymentReceivedDate] = useState<Date | undefined>(
    parseDateOnly(investment?.payment_received_date ?? null)
  );
  const [notes, setNotes] = useState(investment?.notes ?? "");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!dialogOpen) return;
    setPackageName(investment?.package_name ?? "");
    setNumAuditions(
      investment?.num_auditions !== null && investment?.num_auditions !== undefined
        ? String(investment.num_auditions)
        : ""
    );
    setStartDate(parseDateOnly(investment?.start_date ?? null));
    setEndDate(parseDateOnly(investment?.end_date ?? null));
    setTotalPrice(
      investment?.total_price_usd !== null && investment?.total_price_usd !== undefined
        ? String(investment.total_price_usd)
        : ""
    );
    setPerAuditionPrice(
      investment?.price_per_audition_usd !== null &&
        investment?.price_per_audition_usd !== undefined
        ? String(investment.price_per_audition_usd)
        : ""
    );
    setPaymentReceivedDate(parseDateOnly(investment?.payment_received_date ?? null));
    setNotes(investment?.notes ?? "");
    setError(null);
    setConfirmingDelete(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dialogOpen, investment?.id]);

  async function handleSave() {
    if (!packageName.trim()) {
      setError("Package name is required.");
      return;
    }
    setSaving(true);
    setError(null);
    const supabase = createClient();

    const payload = {
      package_name: packageName.trim(),
      num_auditions: numAuditions.trim() ? parseInt(numAuditions, 10) : null,
      start_date: startDate ? format(startDate, "yyyy-MM-dd") : null,
      end_date: endDate ? format(endDate, "yyyy-MM-dd") : null,
      total_price_usd: totalPrice.trim() ? parseFloat(totalPrice) : null,
      price_per_audition_usd: perAuditionPrice.trim() ? parseFloat(perAuditionPrice) : null,
      payment_received_date: paymentReceivedDate
        ? format(paymentReceivedDate, "yyyy-MM-dd")
        : null,
      notes: notes.trim() || null,
    };

    if (mode === "create") {
      const { data: userRes } = await supabase.auth.getUser();
      const { error } = await supabase.from("package_investments").insert({
        ...payload,
        partner_id: partnerId,
        created_by: userRes?.user?.id ?? null,
      });
      setSaving(false);
      if (error) {
        setError(error.message);
        return;
      }
      setDialogOpen(false);
      router.refresh();
    } else if (investment) {
      const { error } = await supabase
        .from("package_investments")
        .update(payload)
        .eq("id", investment.id);
      setSaving(false);
      if (error) {
        setError(error.message);
        return;
      }
      setDialogOpen(false);
      router.refresh();
    }
  }

  async function handleDelete() {
    if (!investment) return;
    setDeleting(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("package_investments")
      .delete()
      .eq("id", investment.id);
    setDeleting(false);
    if (error) {
      setError(error.message);
      return;
    }
    setDialogOpen(false);
    router.refresh();
  }

  return (
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
      {mode === "create" && (
        <DialogTrigger asChild>
          <Button size="sm">
            <Plus className="mr-1.5 h-4 w-4" />
            Add investment
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "Add investment" : "Edit investment"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="inv-package-name">Package name *</Label>
              <Input
                id="inv-package-name"
                placeholder="e.g. 2025/2026"
                value={packageName}
                onChange={(e) => setPackageName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="inv-num-auditions">Number of auditions</Label>
              <Input
                id="inv-num-auditions"
                type="number"
                min={0}
                value={numAuditions}
                onChange={(e) => setNumAuditions(e.target.value)}
              />
            </div>
            <div />
            <DatePickerField label="Package start date" date={startDate} onChange={setStartDate} />
            <DatePickerField label="Package end date" date={endDate} onChange={setEndDate} />
            <div className="space-y-2">
              <Label htmlFor="inv-total-price">Package total price (USD)</Label>
              <Input
                id="inv-total-price"
                type="number"
                min={0}
                step="0.01"
                value={totalPrice}
                onChange={(e) => setTotalPrice(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="inv-per-audition-price">Per audition price (USD)</Label>
              <Input
                id="inv-per-audition-price"
                type="number"
                min={0}
                step="0.01"
                value={perAuditionPrice}
                onChange={(e) => setPerAuditionPrice(e.target.value)}
              />
            </div>
            <DatePickerField
              label="Date payment received"
              date={paymentReceivedDate}
              onChange={setPaymentReceivedDate}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="inv-notes">Notes</Label>
            <Textarea
              id="inv-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>

        <DialogFooter className={mode === "edit" ? "sm:justify-between" : undefined}>
          {mode === "edit" &&
            (confirmingDelete ? (
              <div className="flex w-full items-center justify-end gap-2">
                <span className="mr-auto whitespace-nowrap text-xs text-muted-foreground">
                  Delete this investment?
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
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="text-destructive hover:text-destructive"
                onClick={() => setConfirmingDelete(true)}
                disabled={saving}
              >
                <Trash2 className="mr-1.5 h-4 w-4" />
                Delete
              </Button>
            ))}
          {!confirmingDelete && (
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? "Saving…" : mode === "create" ? "Add investment" : "Save changes"}
              </Button>
            </div>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
