"use client";

import { useState } from "react";
import { Lock } from "lucide-react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency, formatDate } from "@/lib/format";
import { PackageInvestmentDialog } from "@/components/annual-partners/package-investment-dialog";
import type { Tables } from "@/lib/supabase/types";

type Investment = Tables<"package_investments">;

export function PackageInvestmentsModule({
  partnerId,
  investments,
}: {
  partnerId: string;
  investments: Investment[];
}) {
  const [editing, setEditing] = useState<Investment | null>(null);

  const sorted = [...investments].sort((a, b) => {
    const aStart = a.start_date ? new Date(a.start_date).getTime() : 0;
    const bStart = b.start_date ? new Date(b.start_date).getTime() : 0;
    return bStart - aStart;
  });

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Lock className="h-3.5 w-3.5" />
          Only visible to you — track what we charged for each package,
          year over year.
        </p>
        <PackageInvestmentDialog mode="create" partnerId={partnerId} />
      </div>

      {sorted.length === 0 ? (
        <p className="rounded-md border border-dashed py-6 text-center text-sm text-muted-foreground">
          No investments logged yet.
        </p>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Package</TableHead>
                <TableHead>Date range</TableHead>
                <TableHead>Auditions</TableHead>
                <TableHead>Total price</TableHead>
                <TableHead>Per audition</TableHead>
                <TableHead>Payment received</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((inv) => (
                <TableRow
                  key={inv.id}
                  className="cursor-pointer"
                  onClick={() => setEditing(inv)}
                >
                  <TableCell className="font-medium">{inv.package_name}</TableCell>
                  <TableCell>
                    {formatDate(inv.start_date)} – {formatDate(inv.end_date)}
                  </TableCell>
                  <TableCell>{inv.num_auditions ?? "—"}</TableCell>
                  <TableCell>{formatCurrency(inv.total_price_usd)}</TableCell>
                  <TableCell>{formatCurrency(inv.price_per_audition_usd)}</TableCell>
                  <TableCell>{formatDate(inv.payment_received_date)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {editing && (
        <PackageInvestmentDialog
          mode="edit"
          partnerId={partnerId}
          investment={editing}
          open={!!editing}
          onOpenChange={(o) => {
            if (!o) setEditing(null);
          }}
        />
      )}
    </div>
  );
}
