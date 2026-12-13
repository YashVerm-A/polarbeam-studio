import { maskPhone } from "@/lib/utils";

type BookingLike = {
  id: string;
  publicToken: string;
  startAt: Date;
  endAt: Date;
  status: string;
  amountInr: number;
  depositInr: number;
  paymentStatus: string;
  paymentDueAt?: Date | null;
  notes?: string | null;
  createdAt: Date;
  service: { name: string; durationMin: number; bufferBeforeMin?: number; bufferAfterMin?: number };
  staff: { name: string };
  customer: { name: string; phone: string };
  tenant?: {
    slug: string;
    name: string;
    brandColor: string;
    timezone: string;
    cancellationWindowHours: number;
    refundPolicy: string;
    address?: string | null;
    phone?: string;
  };
};

export function toPublicBooking(booking: BookingLike) {
  return {
    id: booking.id,
    token: booking.publicToken,
    startAt: booking.startAt.toISOString(),
    endAt: booking.endAt.toISOString(),
    status: booking.status,
    amountInr: booking.amountInr,
    depositInr: booking.depositInr,
    paymentStatus: booking.paymentStatus,
    paymentDueAt: booking.paymentDueAt?.toISOString() ?? null,
    notes: booking.notes ?? null,
    createdAt: booking.createdAt.toISOString(),
    service: {
      name: booking.service.name,
      durationMin: booking.service.durationMin,
    },
    staff: { name: booking.staff.name },
    customer: {
      name: booking.customer.name,
      phone: maskPhone(booking.customer.phone),
    },
    business: booking.tenant
      ? {
          slug: booking.tenant.slug,
          name: booking.tenant.name,
          brandColor: booking.tenant.brandColor,
          timezone: booking.tenant.timezone,
          cancellationWindowHours: booking.tenant.cancellationWindowHours,
          refundPolicy: booking.tenant.refundPolicy,
          address: booking.tenant.address ?? null,
          phone: booking.tenant.phone,
        }
      : undefined,
  };
}
