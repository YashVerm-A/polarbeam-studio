import type { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { queueBookingMessages } from "@/lib/jobs/messages";
import { verifyRazorpayWebhook } from "@/lib/payments/razorpay";

export const dynamic = "force-dynamic";

type RazorpayWebhook = {
  event?: string;
  event_id?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        amount?: number;
        status?: string;
        method?: string;
      };
    };
  };
};

export async function POST(request: NextRequest) {
  const raw = await request.text();
  const signature = request.headers.get("x-razorpay-signature");

  if (!process.env.RAZORPAY_WEBHOOK_SECRET) {
    return Response.json({ error: "Razorpay webhook secret is not configured." }, { status: 503 });
  }
  if (!verifyRazorpayWebhook(raw, signature)) {
    return Response.json({ error: "Invalid signature." }, { status: 401 });
  }

  let payload: RazorpayWebhook;
  try {
    payload = JSON.parse(raw) as RazorpayWebhook;
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const event = payload.event ?? "unknown";
  const paymentEntity = payload.payload?.payment?.entity;
  const eventId = payload.event_id ?? `${event}:${paymentEntity?.id ?? paymentEntity?.order_id ?? Date.now()}`;

  try {
    await prisma.webhookEvent.create({
      data: { provider: "razorpay", eventId },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return Response.json({ ok: true, duplicate: true });
    }
    console.error("[razorpay] dedupe failed", error);
    return Response.json({ error: "Webhook processing failed." }, { status: 500 });
  }

  if (!paymentEntity?.order_id) {
    return Response.json({ ok: true, ignored: true });
  }

  const payment = await prisma.payment.findFirst({
    where: { providerOrderId: paymentEntity.order_id },
  });

  if (!payment) {
    return Response.json({ ok: true, ignored: true, reason: "Unknown order" });
  }

  if (event === "payment.failed") {
    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: "FAILED",
        rawPayload: payload as unknown as Prisma.InputJsonValue,
      },
    });
    return Response.json({ ok: true });
  }

  if (event === "payment.captured" || event === "order.paid") {
    const booking = await prisma.booking.findFirst({
      where: { id: payment.bookingId, tenantId: payment.tenantId },
    });
    if (!booking) return Response.json({ ok: true, ignored: true });

    await prisma.$transaction([
      prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: "CAPTURED",
          providerPaymentId: paymentEntity.id ?? payment.providerPaymentId,
          rawPayload: payload as unknown as Prisma.InputJsonValue,
        },
      }),
      prisma.booking.update({
        where: { id: booking.id },
        data: {
          status: booking.status === "CANCELLED" ? "CANCELLED" : "CONFIRMED",
          paymentStatus: payment.amountInr >= booking.amountInr ? "PAID" : "DEPOSIT_PAID",
          paymentDueAt: null,
        },
      }),
    ]);

    if (booking.status !== "CANCELLED") {
      await queueBookingMessages(booking.id);
    }
    return Response.json({ ok: true });
  }

  return Response.json({ ok: true, ignored: event });
}
