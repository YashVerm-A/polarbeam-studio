"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { BookingStatus } from "@prisma/client";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const OPTIONS: Record<BookingStatus, { value: string; label: string }[]> = {
  PENDING_PAYMENT: [
    { value: "CONFIRMED", label: "Confirm without online payment" },
    { value: "CANCELLED", label: "Cancel booking" },
  ],
  CONFIRMED: [
    { value: "COMPLETED", label: "Mark completed" },
    { value: "NO_SHOW", label: "Mark no-show" },
    { value: "CANCELLED", label: "Cancel booking" },
  ],
  COMPLETED: [],
  NO_SHOW: [{ value: "CONFIRMED", label: "Reopen as confirmed" }],
  CANCELLED: [{ value: "CONFIRMED", label: "Reinstate booking" }],
};

export function BookingStatusControl({
  bookingId,
  status,
  customerName,
}: {
  bookingId: string;
  status: BookingStatus;
  customerName: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const options = OPTIONS[status];

  if (options.length === 0) {
    return <span className="text-[10px] text-muted-foreground">No actions</span>;
  }

  async function update(next: string) {
    if (next === "CANCELLED") {
      const ok = window.confirm(
        `Cancel ${customerName}'s booking? The policy window decides whether the deposit is refunded.`,
      );
      if (!ok) return;
    }
    setLoading(true);
    try {
      const response = await fetch(`/api/dashboard/bookings/${bookingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not update the booking.");
      toast.success("Booking updated");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update the booking.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Select onValueChange={update} disabled={loading}>
      <SelectTrigger className="h-8 w-[190px] rounded-lg border-dashed bg-transparent px-2.5 text-[11px]">
        <SelectValue placeholder={loading ? "Updating…" : "Change status"} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value} className="text-xs">
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
      {loading && <Loader2 className="sr-only animate-spin" />}
    </Select>
  );
}
