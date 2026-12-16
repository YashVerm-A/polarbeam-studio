import { prisma } from "@/lib/db";

/**
 * Expire unpaid pending bookings once their 15-minute hold has passed.
 * Returns the number of bookings cancelled.
 */
export async function expirePendingBookings(now = new Date()) {
  const stale = await prisma.booking.findMany({
    where: { status: "PENDING_PAYMENT", paymentDueAt: { lt: now } },
    select: { id: true },
  });
  if (stale.length === 0) return 0;

  const result = await prisma.booking.updateMany({
    where: { id: { in: stale.map((item) => item.id) }, status: "PENDING_PAYMENT" },
    data: {
      status: "CANCELLED",
      cancelledAt: now,
      cancellationReason: "Payment not completed in time",
    },
  });
  return result.count;
}
