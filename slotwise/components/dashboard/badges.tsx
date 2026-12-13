import { Badge } from "@/components/ui/badge";
import { riskBadgeVariant, riskLabel } from "@/lib/risk/score";
import type { BookingStatus, PaymentStatus, RiskLevel } from "@prisma/client";

const statusMap: Record<
  BookingStatus,
  { label: string; variant: "success" | "warning" | "danger" | "muted" | "outline" }
> = {
  PENDING_PAYMENT: { label: "Awaiting deposit", variant: "warning" },
  CONFIRMED: { label: "Confirmed", variant: "success" },
  COMPLETED: { label: "Completed", variant: "muted" },
  CANCELLED: { label: "Cancelled", variant: "danger" },
  NO_SHOW: { label: "No-show", variant: "danger" },
};

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const entry = statusMap[status];
  return <Badge variant={entry.variant}>{entry.label}</Badge>;
}

export function RiskBadge({ level, score }: { level: RiskLevel; score?: number }) {
  return (
    <Badge variant={riskBadgeVariant(level)}>
      {riskLabel(level)}
      {typeof score === "number" ? ` · ${score}` : ""}
    </Badge>
  );
}

const paymentMap: Record<PaymentStatus, { label: string; variant: "success" | "warning" | "danger" | "muted" | "outline" }> = {
  UNPAID: { label: "Unpaid", variant: "muted" },
  DEPOSIT_PAID: { label: "Deposit paid", variant: "success" },
  PAID: { label: "Paid", variant: "success" },
  REFUNDED: { label: "Refunded", variant: "outline" },
  PARTIALLY_REFUNDED: { label: "Part refund", variant: "outline" },
};

export function PaymentBadge({ status }: { status: PaymentStatus }) {
  const entry = paymentMap[status];
  return <Badge variant={entry.variant}>{entry.label}</Badge>;
}
