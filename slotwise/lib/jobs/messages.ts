import type { Booking, Customer, MessageKind, Service, Tenant } from "@prisma/client";
import { prisma } from "@/lib/db";
import { sendWhatsAppMessage } from "@/lib/whatsapp/client";
import { renderTemplate, renderWinback, templateNameFor } from "@/lib/whatsapp/templates";
import { daysBetween } from "@/lib/time";

type FullBooking = Booking & {
  customer: Customer;
  service: Service;
  tenant: Tenant;
};

async function loadBooking(bookingId: string): Promise<FullBooking | null> {
  return prisma.booking.findUnique({
    where: { id: bookingId },
    include: { customer: true, service: true, tenant: true },
  });
}

function templateContext(booking: FullBooking) {
  return {
    booking,
    service: booking.service,
    customer: booking.customer,
    tenant: booking.tenant,
  };
}

/**
 * Queue the full lifecycle for a confirmed booking: confirmation now, 24h and
 * 2h reminders, an extra nudge for high-risk bookings, and a review request.
 * Safe to call more than once for the same booking.
 */
export async function queueBookingMessages(bookingId: string) {
  const booking = await loadBooking(bookingId);
  if (!booking) return;

  const existing = await prisma.message.count({
    where: { bookingId, kind: "CONFIRMATION" },
  });
  if (existing > 0) {
    await dispatchDueMessages({ tenantId: booking.tenantId, bookingId });
    return;
  }

  const now = new Date();
  const rows: {
    tenantId: string;
    customerId: string;
    bookingId: string;
    kind: MessageKind;
    body: string;
    templateName: string;
    scheduledAt: Date;
  }[] = [];

  const add = (kind: MessageKind, at: Date) => {
    if (at.getTime() > now.getTime() - 1000) {
      rows.push({
        tenantId: booking.tenantId,
        customerId: booking.customerId,
        bookingId: booking.id,
        kind,
        body: renderTemplate(kind, templateContext(booking)),
        templateName: templateNameFor(kind),
        scheduledAt: at,
      });
    }
  };

  add("CONFIRMATION", now);
  add("REMINDER_24H", new Date(booking.startAt.getTime() - 24 * 60 * 60_000));
  add("REMINDER_2H", new Date(booking.startAt.getTime() - 2 * 60 * 60_000));
  if (booking.riskLevel === "HIGH") {
    add("REMINDER_EXTRA", new Date(booking.startAt.getTime() - 6 * 60 * 60_000));
  }
  add("REVIEW_REQUEST", new Date(booking.endAt.getTime() + 2 * 60 * 60_000));

  if (rows.length > 0) {
    await prisma.message.createMany({ data: rows });
  }

  await dispatchDueMessages({ tenantId: booking.tenantId, bookingId });
}

/** Cancel any messages that have not gone out yet (e.g. after cancellation). */
export async function cancelQueuedMessages(bookingId: string, exceptKind?: MessageKind) {
  await prisma.message.updateMany({
    where: { bookingId, status: "QUEUED", ...(exceptKind ? { kind: { not: exceptKind } } : {}) },
    data: { status: "CANCELLED" },
  });
}

/** Queue a fresh set of reminders after a reschedule, keeping the confirmation. */
export async function refreshReminderMessages(bookingId: string) {
  const booking = await loadBooking(bookingId);
  if (!booking) return;
  await cancelQueuedMessages(bookingId);
  const now = new Date();
  const rows = [
    {
      kind: "REMINDER_24H" as const,
      at: new Date(booking.startAt.getTime() - 24 * 60 * 60_000),
    },
    {
      kind: "REMINDER_2H" as const,
      at: new Date(booking.startAt.getTime() - 2 * 60 * 60_000),
    },
  ].filter((row) => row.at.getTime() > now.getTime());

  for (const row of rows) {
    await prisma.message.create({
      data: {
        tenantId: booking.tenantId,
        customerId: booking.customerId,
        bookingId: booking.id,
        kind: row.kind,
        body: renderTemplate(row.kind, templateContext(booking)),
        templateName: templateNameFor(row.kind),
        scheduledAt: row.at,
      },
    });
  }
  await dispatchDueMessages({ tenantId: booking.tenantId, bookingId });
}

/** Queue a review request immediately when an owner marks a booking complete. */
export async function queueReviewMessage(bookingId: string) {
  const booking = await loadBooking(bookingId);
  if (!booking) return;
  const existing = await prisma.message.count({
    where: { bookingId, kind: "REVIEW_REQUEST" },
  });
  if (existing > 0) return;

  await prisma.message.create({
    data: {
      tenantId: booking.tenantId,
      customerId: booking.customerId,
      bookingId: booking.id,
      kind: "REVIEW_REQUEST",
      body: renderTemplate("REVIEW_REQUEST", templateContext(booking)),
      templateName: templateNameFor("REVIEW_REQUEST"),
      scheduledAt: new Date(),
    },
  });
  await dispatchDueMessages({ tenantId: booking.tenantId, bookingId });
}

export async function dispatchDueMessages(options: { tenantId?: string; bookingId?: string; now?: Date } = {}) {
  const now = options.now ?? new Date();
  const due = await prisma.message.findMany({
    where: {
      ...(options.tenantId ? { tenantId: options.tenantId } : {}),
      ...(options.bookingId ? { bookingId: options.bookingId } : {}),
      status: "QUEUED",
      scheduledAt: { lte: now },
    },
    include: { tenant: true, customer: true, booking: { include: { service: true } } },
    orderBy: { scheduledAt: "asc" },
    take: 100,
  });

  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const message of due) {
    if (message.customer?.optOut && message.kind !== "CONFIRMATION") {
      await prisma.message.update({
        where: { id: message.id },
        data: { status: "CANCELLED", error: "Customer opted out of WhatsApp messages." },
      });
      skipped += 1;
      continue;
    }

    const result = await sendWhatsAppMessage({
      tenant: message.tenant,
      to: message.customer?.phone ?? "",
      body: message.body,
      templateName: message.templateName ?? undefined,
    });

    if (result.error) {
      await prisma.message.update({
        where: { id: message.id },
        data: { status: "FAILED", error: result.error },
      });
      failed += 1;
    } else {
      await prisma.message.update({
        where: { id: message.id },
        data: {
          status: result.mocked ? "MOCKED" : "SENT",
          sentAt: new Date(),
          meta: result.messageId ? { providerMessageId: result.messageId } : undefined,
        },
      });
      sent += 1;
    }
  }

  return { processed: due.length, sent, failed, skipped };
}

/** Find customers whose last visit was over 45 days ago and queue a win-back. */
export async function queueWinbackMessages(tenantId?: string, now = new Date()) {
  const tenants = tenantId
    ? await prisma.tenant.findMany({ where: { id: tenantId } })
    : await prisma.tenant.findMany();

  let queued = 0;
  for (const tenant of tenants) {
    const customers = await prisma.customer.findMany({
      where: { tenantId: tenant.id, optOut: false },
      include: {
        bookings: {
          where: { status: { in: ["COMPLETED", "CONFIRMED"] } },
          orderBy: { startAt: "desc" },
          take: 1,
          include: { service: true },
        },
      },
      take: 300,
    });

    for (const customer of customers) {
      const last = customer.bookings[0];
      if (!last) continue;
      const inactiveDays = daysBetween(last.startAt, now);
      if (inactiveDays < 45) continue;

      const recentWinback = await prisma.message.findFirst({
        where: {
          tenantId: tenant.id,
          customerId: customer.id,
          kind: "WINBACK",
          createdAt: { gte: new Date(now.getTime() - 30 * 24 * 60 * 60_000) },
        },
      });
      if (recentWinback) continue;

      await prisma.message.create({
        data: {
          tenantId: tenant.id,
          customerId: customer.id,
          bookingId: last.id,
          kind: "WINBACK",
          body: renderWinback(tenant, customer, last.service.name),
          templateName: templateNameFor("WINBACK"),
          scheduledAt: now,
        },
      });
      queued += 1;
    }
  }

  const dispatched = await dispatchDueMessages({ tenantId, now });
  return { queued, ...dispatched };
}

export async function expirePendingBookings(now = new Date()) {
  const stale = await prisma.booking.findMany({
    where: { status: "PENDING_PAYMENT", paymentDueAt: { lt: now } },
    select: { id: true, tenantId: true },
  });
  if (stale.length === 0) return 0;

  await prisma.$transaction([
    prisma.booking.updateMany({
      where: { id: { in: stale.map((item) => item.id) } },
      data: {
        status: "CANCELLED",
        cancelledAt: now,
        cancellationReason: "Payment not completed in time",
      },
    }),
    prisma.message.updateMany({
      where: { bookingId: { in: stale.map((item) => item.id) }, status: "QUEUED" },
      data: { status: "CANCELLED", error: "Booking expired before payment." },
    }),
  ]);
  return stale.length;
}
