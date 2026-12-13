import type { Booking, Payment, Tenant } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "@/lib/auth-guard";
import {
  createRazorpayOrder,
  paymentsMode,
  razorpayKeyId,
  refundRazorpayPayment,
  verifyCheckoutSignature,
} from "@/lib/payments/razorpay";
import { queueBookingMessages } from "@/lib/jobs/messages";

export type CheckoutInfo = {
  provider: "MOCK" | "RAZORPAY";
  amountInr: number;
  orderId?: string;
  keyId?: string;
  bookingToken: string;
};

export async function ensurePaymentOrder(booking: Booking, tenant: Tenant): Promise<CheckoutInfo> {
  if (booking.depositInr <= 0) {
    return { provider: "MOCK", amountInr: 0, bookingToken: booking.publicToken };
  }

  let payment = await prisma.payment.findFirst({
    where: { tenantId: booking.tenantId, bookingId: booking.id },
    orderBy: { createdAt: "desc" },
  });

  if (!payment) {
    payment = await prisma.payment.create({
      data: {
        tenantId: booking.tenantId,
        bookingId: booking.id,
        provider: paymentsMode() === "live" ? "RAZORPAY" : "MOCK",
        amountInr: booking.depositInr,
        status: "CREATED",
      },
    });
  }

  if (paymentsMode() === "mock") {
    return {
      provider: "MOCK",
      amountInr: payment.amountInr,
      bookingToken: booking.publicToken,
    };
  }

  if (!payment.providerOrderId) {
    const order = await createRazorpayOrder({
      amountInr: payment.amountInr,
      receipt: booking.id,
      notes: {
        tenantSlug: tenant.slug,
        bookingId: booking.id,
        customerId: booking.customerId,
      },
    });
    payment = await prisma.payment.update({
      where: { id: payment.id },
      data: { providerOrderId: order.orderId, provider: "RAZORPAY" },
    });
  }

  return {
    provider: "RAZORPAY",
    amountInr: payment.amountInr,
    orderId: payment.providerOrderId ?? undefined,
    keyId: razorpayKeyId(),
    bookingToken: booking.publicToken,
  };
}

async function confirmBookingAfterPayment(bookingId: string, tenantId: string, provider: "MOCK" | "RAZORPAY" | "CASH") {
  const booking = await prisma.booking.findFirst({ where: { id: bookingId, tenantId } });
  if (!booking) throw new ApiError(404, "Booking not found.");
  if (booking.status === "CONFIRMED" || booking.status === "COMPLETED") return booking;

  const captured = await prisma.payment.aggregate({
    where: { tenantId, bookingId, status: "CAPTURED" },
    _sum: { amountInr: true },
  });
  const paidInr = captured._sum.amountInr ?? 0;

  const updated = await prisma.booking.update({
    where: { id: booking.id },
    data: {
      status: "CONFIRMED",
      paymentStatus: paidInr >= booking.amountInr ? "PAID" : paidInr > 0 ? "DEPOSIT_PAID" : "UNPAID",
      paymentDueAt: null,
    },
  });

  await queueBookingMessages(updated.id);
  return updated;
}

export async function captureMockPayment(token: string, options: { payFull?: boolean } = {}) {
  const booking = await prisma.booking.findUnique({
    where: { publicToken: token },
    include: { payments: { orderBy: { createdAt: "desc" } } },
  });
  if (!booking) throw new ApiError(404, "Booking not found.");
  if (booking.status === "CANCELLED") throw new ApiError(409, "This booking was cancelled.");
  if (booking.depositInr <= 0) throw new ApiError(400, "This booking does not need a payment.");
  if (booking.status === "CONFIRMED" || booking.status === "COMPLETED") {
    return { booking, alreadyPaid: true };
  }

  const payment = booking.payments[0];
  if (!payment) throw new ApiError(409, "No payment is attached to this booking.");

  const amount = options.payFull ? booking.amountInr : booking.depositInr;

  await prisma.payment.update({
    where: { id: payment.id },
    data: {
      status: "CAPTURED",
      provider: "MOCK",
      amountInr: amount,
      rawPayload: {
        mode: "mock",
        capturedAt: new Date().toISOString(),
        paidFull: Boolean(options.payFull),
      },
    },
  });

  const updated = await confirmBookingAfterPayment(booking.id, booking.tenantId, "MOCK");
  return { booking: updated, alreadyPaid: false };
}

export async function captureRazorpayPayment(input: {
  token: string;
  orderId: string;
  paymentId: string;
  signature: string;
}) {
  if (!verifyCheckoutSignature({ orderId: input.orderId, paymentId: input.paymentId, signature: input.signature })) {
    throw new ApiError(400, "Payment signature verification failed.");
  }

  const booking = await prisma.booking.findUnique({
    where: { publicToken: input.token },
    include: { payments: { orderBy: { createdAt: "desc" } } },
  });
  if (!booking) throw new ApiError(404, "Booking not found.");
  if (booking.status === "CANCELLED") throw new ApiError(409, "This booking was cancelled.");

  const payment = booking.payments.find((item) => item.providerOrderId === input.orderId) ?? booking.payments[0];
  if (!payment) throw new ApiError(409, "No payment is attached to this booking.");

  await prisma.payment.update({
    where: { id: payment.id },
    data: {
      status: "CAPTURED",
      providerPaymentId: input.paymentId,
      provider: "RAZORPAY",
      rawPayload: { orderId: input.orderId, paymentId: input.paymentId },
    },
  });

  const updated = await confirmBookingAfterPayment(booking.id, booking.tenantId, "RAZORPAY");
  return { booking: updated };
}

export async function recordCashPayment(booking: Booking) {
  if (booking.paymentStatus === "PAID") return booking;

  const paidAmount = Math.max(0, booking.amountInr - booking.depositInr);
  await prisma.payment.create({
    data: {
      tenantId: booking.tenantId,
      bookingId: booking.id,
      provider: "CASH",
      amountInr: paidAmount,
      status: "CAPTURED",
      rawPayload: { mode: "cash" },
    },
  });

  return prisma.booking.update({
    where: { id: booking.id },
    data: { paymentStatus: "PAID" },
  });
}

export async function refundDeposit(booking: Booking & { payments: Payment[] }, amountInr: number) {
  if (amountInr <= 0) return { refunded: 0, mock: true };
  const payment = booking.payments.find((item) => item.status === "CAPTURED");
  if (!payment) return { refunded: 0, mock: true };

  if (payment.provider === "RAZORPAY" && payment.providerPaymentId && paymentsMode() === "live") {
    const refundId = await refundRazorpayPayment(payment.providerPaymentId, amountInr);
    await prisma.payment.update({
      where: { id: payment.id },
      data: { status: "REFUNDED", rawPayload: { ...(payment.rawPayload as object), refundId } },
    });
    return { refunded: amountInr, mock: false };
  }

  await prisma.payment.update({
    where: { id: payment.id },
    data: { status: "REFUNDED", rawPayload: { ...(payment.rawPayload as object), refundedAt: new Date().toISOString() } },
  });
  return { refunded: amountInr, mock: true };
}
