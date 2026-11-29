"use client";

import Link from "next/link";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { formatQuantity } from "../quantity";

export type StockHolder = {
  id: string;
  qty: string;
  facility: { id: string; name: string };
  company: { id: string; name: string };
};

export function StockHoldersDialog({
  variantName,
  unit,
  holders,
  onClose,
}: {
  variantName: string;
  unit: string;
  holders: StockHolder[];
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Stock movement</DialogTitle>
          <DialogDescription>
            Choose a location for {variantName} history.
          </DialogDescription>
        </DialogHeader>
        <ul className="divide-y rounded-md border">
          {holders.map((holder) => (
            <li key={holder.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="font-medium">{holder.facility.name}</p>
                <p className="text-xs text-muted-foreground">
                  {holder.company.name} · {formatQuantity(holder.qty)} {unit}
                </p>
              </div>
              <Button asChild size="sm">
                <Link href={`/inventory/${holder.id}/history`}>View history</Link>
              </Button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
