import { randomBytes } from "crypto";
import { Prisma, type BookingStatus } from "@prisma/client";
import { ApiError } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { getAvailability } from "@/lib/booking/availability";
import {
  cancelQueuedMessages,
  expirePendingBookings,
  queueBookingMessages,
  queueReviewMessage,
  refreshReminderMessages,
} from "@/lib/jobs/messages";
import { refundDeposit, recordCashPayment } from "@/lib/payments/service";
import {
  getCustomer,
  getService,
  getStaff,
  getTenantBySlug,
  listBookingsForStaffRange,
} from "@/lib/repositories";
import { HIGH_RISK_MIN_DEPOSIT_PERCENT, scoreBookingRisk } from "@/lib/risk/score";
import { dayKey, minutesOfDay, weekdayOfKey } from "@/lib/time";

export type CreateBookingInput = {
  slug: string;
  serviceId: string;
  staffId: string;
  startAt: Date;
  name: string;
  phone: string;
  email?: string;
  notes?: string;
  source?: "PUBLIC" | "AI" | "WHATSAPP" | "DASHBOARD";
};

export type CreatedBooking = Awaited<ReturnType<typeof createBookingRecord>>;

export async function createBooking(input: CreateBookingInput, options: { now?: Date } = {}) {
  const now = options.now ?? new Date();
  const tenant = await getTenantBySlug(input.slug);
  if (!tenant) throw new ApiError(404, "Business not found.");

  const service = await getService(tenant.id, input.serviceId);
  if (!service || !service.active) throw new ApiError(404, "Service not found.");

  const staff = await getStaff(tenant.id, input.staffId);
  if (!staff || !staff.active) throw new ApiError(404, "Staff member not found.");
  if (!staff.services.some((assignment) => assignment.serviceId === service.id)) {
    throw new ApiError(400, "That staff member does not offer this service.");
  }

  const dateKey = dayKey(input.startAt, tenant.timezone);
  const availability = await getAvailability(
    { slug: tenant.slug, serviceId: service.id, dateKey, staffId: staff.id },
    { now },
  );
  if (!availability.slots.some((slot) => new Date(slot.startAt).getTime() === input.startAt.getTime())) {
    throw new ApiError(409, "That time is no longer available. Please pick another slot.");
  }

  const existingCustomer = await prisma.customer.findUnique({
    where: { tenantId_phone: { tenantId: tenant.id, phone: input.phone } },
  });

  let priorNoShows = 0;
  let priorCompleted = 0;
  let priorCancellations = 0;
  if (existingCustomer) {
    const history = await prisma.booking.groupBy({
      by: ["status"],
      where: { tenantId: tenant.id, customerId: existingCustomer.id },
      _count: { _all: true },
    });
    for (const row of history) {
      if (row.status === "NO_SHOW") priorNoShows = row._count._all;
      if (row.status === "COMPLETED") priorCompleted = row._count._all;
      if (row.status === "CANCELLED") priorCancellations = row._count._all;
    }
  }

  const leadTimeHours = (input.startAt.getTime() - now.getTime()) / 3_600_000;
  const baseDepositPercent = service.depositPercent ?? tenant.depositPercent;
  const preliminary = scoreBookingRisk({
    priorNoShows,
    priorCompleted,
    priorCancellations,
    leadTimeHours,
    dayOfWeek: weekdayOfKey(dateKey),
    startHour: Math.floor(minutesOfDay(input.startAt, tenant.timezone) / 60),
    isFirstTime: !existingCustomer,
  });

  const depositPercent =
    preliminary.level === "HIGH"
      ? Math.max(baseDepositPercent, HIGH_RISK_MIN_DEPOSIT_PERCENT)
      : baseDepositPercent;

  // The deposit is a mitigation, not a completed action. Keep the risk level
  // computed before the deposit bump so high-risk bookings stay high-risk and
  // always request the minimum deposit.
  const risk = preliminary;

  const depositInr = depositPercent > 0 ? Math.round((service.priceInr * depositPercent) / 100) : 0;
  const blockStart = new Date(input.startAt.getTime() - service.bufferBeforeMin * 60_000);
  const blockEnd = new Date(
    input.startAt.getTime() + (service.durationMin + service.bufferAfterMin) * 60_000,
  );
  const endAt = new Date(input.startAt.getTime() + service.durationMin * 60_000);
  const requiresPayment = depositInr > 0;

  const booking = await serializable(async (tx) => {
    await tx.booking.updateMany({
      where: {
        tenantId: tenant.id,
        staffId: staff.id,
        status: "PENDING_PAYMENT",
        paymentDueAt: { lt: now },
      },
      data: {
        status: "CANCELLED",
        cancelledAt: now,
        cancellationReason: "Payment not completed in time",
      },
    });

    const customer = await tx.customer.upsert({
      where: { tenantId_phone: { tenantId: tenant.id, phone: input.phone } },
      create: {
        tenantId: tenant.id,
        name: input.name,
        phone: input.phone,
        email: input.email || null,
        notes: input.notes || null,
      },
      update: {
        name: input.name,
        ...(input.email ? { email: input.email } : {}),
      },
    });

    const created = await tx.booking.create({
      data: {
        publicToken: randomBytes(16).toString("hex"),
        tenantId: tenant.id,
        customerId: customer.id,
        serviceId: service.id,
        staffId: staff.id,
        startAt: input.startAt,
        endAt,
        blockStart,
        blockEnd,
        status: requiresPayment ? "PENDING_PAYMENT" : "CONFIRMED",
        amountInr: service.priceInr,
        depositInr,
        paymentStatus: "UNPAID",
        riskScore: risk.score,
        riskLevel: risk.level,
        source: input.source ?? "PUBLIC",
        notes: input.notes || null,
        paymentDueAt: requiresPayment ? new Date(now.getTime() + 15 * 60_000) : null,
      },
      include: { customer: true, service: true, staff: true },
    });

    if (requiresPayment) {
      await tx.payment.create({
        data: {
          tenantId: tenant.id,
          bookingId: created.id,
          provider: process.env.PAYMENTS_MODE === "live" ? "RAZORPAY" : "MOCK",
          amountInr: depositInr,
          status: "CREATED",
        },
      });
    }

    return created;
  });

  if (!requiresPayment) {
    await queueBookingMessages(booking.id);
  }

  return {
    ...booking,
    tenant,
    depositPercent,
    requiresPayment,
    riskReasons: risk.reasons,
  };
}

async function createBookingRecord() {
  return prisma.booking.findFirstOrThrow({ include: { customer: true, service: true, staff: true } });
}

export async function cancelBooking(input: {
  tenantId: string;
  bookingId: string;
  reason?: string;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const booking = await prisma.booking.findFirst({
    where: { id: input.bookingId, tenantId: input.tenantId },
    include: { tenant: true, payments: true, service: true, customer: true },
  });
  if (!booking) throw new ApiError(404, "Booking not found.");
  if (booking.status === "CANCELLED") throw new ApiError(409, "This booking is already cancelled.");

  const hoursBefore = (booking.startAt.getTime() - now.getTime()) / 3_600_000;
  const eligible = hoursBefore >= booking.tenant.cancellationWindowHours;
  const paidAmount =
    booking.paymentStatus === "PAID"
      ? booking.amountInr
      : booking.paymentStatus === "DEPOSIT_PAID"
        ? booking.depositInr
        : 0;
  const refundAmount = eligible ? paidAmount : 0;

  let refund: { refunded: number; mock: boolean } = { refunded: 0, mock: true };
  if (refundAmount > 0) {
    refund = await refundDeposit(booking, refundAmount);
  }

  const updated = await prisma.booking.update({
    where: { id: booking.id },
    data: {
      status: "CANCELLED",
      cancelledAt: now,
      cancellationReason: input.reason || (eligible ? "Cancelled by customer" : "Cancelled inside the policy window"),
      ...(refundAmount > 0 ? { paymentStatus: "REFUNDED" as const } : {}),
    },
  });

  await cancelQueuedMessages(booking.id);
  return { booking: updated, refundAmount, refund, eligible };
}

export async function rescheduleBooking(input: {
  tenantId: string;
  bookingId: string;
  newStartAt: Date;
  staffId?: string;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const booking = await prisma.booking.findFirst({
    where: { id: input.bookingId, tenantId: input.tenantId },
    include: { tenant: true, service: true, customer: true, staff: true },
  });
  if (!booking) throw new ApiError(404, "Booking not found.");
  if (booking.status === "CANCELLED" || booking.status === "COMPLETED" || booking.status === "NO_SHOW") {
    throw new ApiError(409, "This booking can no longer be rescheduled.");
  }

  const newStaffId = input.staffId ?? booking.staffId;
  const dateKey = dayKey(input.newStartAt, booking.tenant.timezone);
  const availability = await getAvailability(
    {
      slug: booking.tenant.slug,
      serviceId: booking.serviceId,
      dateKey,
      staffId: newStaffId,
    },
    { now },
  );
  if (!availability.slots.some((slot) => new Date(slot.startAt).getTime() === input.newStartAt.getTime())) {
    throw new ApiError(409, "That new time is not available. Please pick another slot.");
  }

  const endAt = new Date(input.newStartAt.getTime() + booking.service.durationMin * 60_000);
  const blockStart = new Date(input.newStartAt.getTime() - booking.service.bufferBeforeMin * 60_000);
  const blockEnd = new Date(
    input.newStartAt.getTime() + (booking.service.durationMin + booking.service.bufferAfterMin) * 60_000,
  );

  const updated = await serializable(async (tx) => {
    return tx.booking.update({
      where: { id: booking.id },
      data: {
        startAt: input.newStartAt,
        endAt,
        blockStart,
        blockEnd,
        staffId: newStaffId,
        paymentDueAt: booking.status === "PENDING_PAYMENT" ? new Date(now.getTime() + 15 * 60_000) : null,
      },
      include: { service: true, staff: true, customer: true },
    });
  });

  await refreshReminderMessages(booking.id);
  return updated;
}

export async function setBookingStatus(input: {
  tenantId: string;
  bookingId: string;
  status: "CONFIRMED" | "COMPLETED" | "NO_SHOW" | "CANCELLED";
  reason?: string;
}) {
  if (input.status === "CANCELLED") {
    return cancelBooking({ tenantId: input.tenantId, bookingId: input.bookingId, reason: input.reason });
  }

  const booking = await prisma.booking.findFirst({
    where: { id: input.bookingId, tenantId: input.tenantId },
    include: { payments: true },
  });
  if (!booking) throw new ApiError(404, "Booking not found.");

  if (input.status === "COMPLETED") {
    await recordCashPayment(booking);
    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: { status: "COMPLETED" },
    });
    await queueReviewMessage(booking.id);
    return { booking: updated };
  }

  if (input.status === "NO_SHOW") {
    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: { status: "NO_SHOW" },
    });
    await cancelQueuedMessages(booking.id);
    return { booking: updated };
  }

  const updated = await prisma.booking.update({
    where: { id: booking.id },
    data: { status: "CONFIRMED", paymentDueAt: null },
  });
  if (booking.status === "PENDING_PAYMENT") {
    await queueBookingMessages(booking.id);
  }
  return { booking: updated };
}

async function serializable<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>, attempts = 3): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await prisma.$transaction(fn, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        timeout: 15000,
      });
    } catch (error) {
      if (isOverlapError(error)) {
        throw new ApiError(409, "That slot was just booked. Please choose another time.");
      }
      if (attempt < attempts && isRetryable(error)) {
        await new Promise((resolve) => setTimeout(resolve, 25 * attempt + Math.random() * 25));
        continue;
      }
      throw error;
    }
  }
}

function isRetryable(error: unknown) {
  const err = error as { code?: string; meta?: { code?: string }; message?: string; cause?: { code?: string; message?: string } };
  const code = err?.meta?.code ?? err?.code ?? err?.cause?.code;
  const text = `${err?.message ?? ""} ${err?.cause?.message ?? ""}`;
  return code === "P2034" || code === "40001" || code === "40P01" || text.includes("40001") || text.includes("40P01");
}

function isOverlapError(error: unknown) {
  const err = error as { code?: string; meta?: { code?: string }; message?: string };
  const text = `${err?.message ?? ""} ${JSON.stringify(err?.meta ?? {})}`;
  return (
    text.includes("23P01") ||
    text.includes("booking_staff_no_overlap") ||
    text.includes("exclusion constraint")
  );
}

export async function refreshExpiredHolds(now = new Date()) {
  return expirePendingBookings(now);
}

export async function getBookingHistory(tenantId: string, customerId: string) {
  return prisma.booking.findMany({
    where: { tenantId, customerId },
    include: { service: true, staff: true },
    orderBy: { startAt: "desc" },
  });
}

export async function upcomingBookingsForCustomer(tenantId: string, customerId: string) {
  return prisma.booking.findMany({
    where: {
      tenantId,
      customerId,
      status: { in: ["CONFIRMED", "PENDING_PAYMENT"] },
      startAt: { gte: new Date() },
    },
    include: { service: true, staff: true, tenant: true },
    orderBy: { startAt: "asc" },
  });
}

export async function getCustomerForTenant(tenantId: string, customerId: string) {
  return getCustomer(tenantId, customerId);
}

export async function getStaffForTenant(tenantId: string, staffId: string) {
  return getStaff(tenantId, staffId);
}

export async function getServiceForTenant(tenantId: string, serviceId: string) {
  return getService(tenantId, serviceId);
}

export async function getBookingsForStaff(tenantId: string, staffId: string, from: Date, to: Date) {
  return listBookingsForStaffRange(tenantId, [staffId], from, to);
}

export type { BookingStatus };
