import type { BookingStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { addDaysToKey, dateLabel, endOfDayUtc, startOfDayUtc, todayKey } from "@/lib/time";

type BookingForAnalytics = {
  status: BookingStatus;
  startAt: Date;
  amountInr: number;
  depositInr: number;
  paymentStatus: string;
  customerId: string;
  serviceId: string;
  service: { name: string };
};

export type AnalyticsData = {
  days: number;
  rangeLabel: string;
  totals: {
    revenue: number;
    bookings: number;
    completed: number;
    noShows: number;
    cancelled: number;
    uniqueCustomers: number;
    repeatCustomers: number;
    avgTicket: number;
    noShowRate: number;
    repeatRate: number;
  };
  daily: { date: string; label: string; revenue: number; bookings: number }[];
  services: { name: string; count: number; revenue: number }[];
  hours: { hour: string; bookings: number }[];
};

function revenueFor(booking: BookingForAnalytics) {
  if (booking.status === "CANCELLED" || booking.status === "NO_SHOW") return 0;
  if (booking.paymentStatus === "PAID") return booking.amountInr;
  if (booking.paymentStatus === "DEPOSIT_PAID") return booking.depositInr;
  return booking.status === "COMPLETED" ? booking.amountInr : 0;
}

export async function getTenantAnalytics(tenantId: string, timezone: string, days = 30, now = new Date()): Promise<AnalyticsData> {
  const endKey = todayKey(timezone);
  const startKey = addDaysToKey(endKey, -(days - 1));
  const from = startOfDayUtc(startKey, timezone);
  const to = endOfDayUtc(endKey, timezone);

  const bookings = (await prisma.booking.findMany({
    where: {
      tenantId,
      startAt: { gte: from, lte: to },
      status: { in: ["CONFIRMED", "COMPLETED", "NO_SHOW", "CANCELLED"] },
    },
    select: {
      status: true,
      startAt: true,
      amountInr: true,
      depositInr: true,
      paymentStatus: true,
      customerId: true,
      serviceId: true,
      service: { select: { name: true } },
    },
    orderBy: { startAt: "asc" },
  })) as BookingForAnalytics[];

  const active = bookings.filter((booking) => booking.status !== "CANCELLED");
  const completed = bookings.filter((booking) => booking.status === "COMPLETED");
  const noShows = bookings.filter((booking) => booking.status === "NO_SHOW");
  const cancelled = bookings.filter((booking) => booking.status === "CANCELLED");

  const dailyKeys = Array.from({ length: days }, (_, index) => addDaysToKey(startKey, index));
  const dailyMap = new Map(
    dailyKeys.map((key) => [
      key,
      {
        date: key,
        label: dateLabel(new Date(`${key}T12:00:00.000Z`), "UTC", "d MMM"),
        revenue: 0,
        bookings: 0,
      },
    ]),
  );

  const serviceMap = new Map<string, { name: string; count: number; revenue: number }>();
  const hourMap = new Map<number, number>();
  const customerCounts = new Map<string, number>();
  let revenue = 0;
  let paidBookings = 0;

  for (const booking of bookings) {
    const revenueAmount = revenueFor(booking);
    revenue += revenueAmount;
    if (revenueAmount > 0) paidBookings += 1;

    if (booking.status === "CANCELLED") continue;

    const key = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(booking.startAt);
    const day = dailyMap.get(key);
    if (day) {
      day.revenue += revenueAmount;
      day.bookings += 1;
    }

    const service = serviceMap.get(booking.serviceId) ?? { name: booking.service.name, count: 0, revenue: 0 };
    service.count += 1;
    service.revenue += revenueAmount;
    serviceMap.set(booking.serviceId, service);

    if (booking.status === "CONFIRMED" || booking.status === "COMPLETED") {
      const hour = Number(
        new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "2-digit", hour12: false }).format(booking.startAt),
      );
      hourMap.set(hour, (hourMap.get(hour) ?? 0) + 1);
    }

    customerCounts.set(booking.customerId, (customerCounts.get(booking.customerId) ?? 0) + 1);
  }

  const uniqueCustomers = customerCounts.size;
  const repeatCustomers = [...customerCounts.values()].filter((count) => count >= 2).length;
  const noShowRate = completed.length + noShows.length > 0 ? (noShows.length / (completed.length + noShows.length)) * 100 : 0;

  const hours = Array.from({ length: 14 }, (_, index) => 8 + index).map((hour) => ({
    hour: `${hour % 12 === 0 ? 12 : hour % 12}${hour >= 12 ? "p" : "a"}`,
    bookings: hourMap.get(hour) ?? 0,
  }));

  return {
    days,
    rangeLabel: `${dateLabel(from, timezone, "d MMM")} – ${dateLabel(to, timezone, "d MMM yyyy")}`,
    totals: {
      revenue,
      bookings: active.length,
      completed: completed.length,
      noShows: noShows.length,
      cancelled: cancelled.length,
      uniqueCustomers,
      repeatCustomers,
      avgTicket: paidBookings > 0 ? Math.round(revenue / paidBookings) : 0,
      noShowRate: Math.round(noShowRate * 10) / 10,
      repeatRate: uniqueCustomers > 0 ? Math.round((repeatCustomers / uniqueCustomers) * 1000) / 10 : 0,
    },
    daily: [...dailyMap.values()],
    services: [...serviceMap.values()].sort((a, b) => b.count - a.count).slice(0, 6),
    hours,
  };
}

export async function getTodaySnapshot(tenantId: string, timezone: string, now = new Date()) {
  const today = todayKey(timezone);
  const from = startOfDayUtc(today, timezone);
  const to = endOfDayUtc(today, timezone);

  const bookings = await prisma.booking.findMany({
    where: {
      tenantId,
      status: { in: ["PENDING_PAYMENT", "CONFIRMED", "COMPLETED", "NO_SHOW"] },
      startAt: { gte: from, lte: to },
    },
    include: {
      customer: true,
      service: { select: { name: true, durationMin: true } },
      staff: { select: { name: true, color: true } },
    },
    orderBy: { startAt: "asc" },
  });

  const revenue = bookings.reduce((sum, booking) => {
    if (booking.status === "COMPLETED") return sum + booking.amountInr;
    if (booking.paymentStatus === "PAID") return sum + booking.amountInr;
    if (booking.paymentStatus === "DEPOSIT_PAID") return sum + booking.depositInr;
    return sum;
  }, 0);

  return { today, from, to, bookings, revenue };
}
