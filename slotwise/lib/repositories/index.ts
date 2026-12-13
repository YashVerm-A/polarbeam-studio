import type { BookingStatus, MessageStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

const bookingInclude = {
  service: true,
  staff: true,
  customer: true,
} satisfies Prisma.BookingInclude;

export async function getTenantBySlug(slug: string) {
  return prisma.tenant.findUnique({ where: { slug } });
}

export async function getTenantById(id: string) {
  return prisma.tenant.findUnique({ where: { id } });
}

export async function getBusinessWithCatalog(slug: string) {
  return prisma.tenant.findUnique({
    where: { slug },
    include: {
      services: { where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] },
      staff: {
        where: { active: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        include: { services: true },
      },
    },
  });
}

export async function listServices(tenantId: string, activeOnly = false) {
  return prisma.service.findMany({
    where: { tenantId, ...(activeOnly ? { active: true } : {}) },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
}

export async function getService(tenantId: string, serviceId: string) {
  return prisma.service.findFirst({ where: { id: serviceId, tenantId } });
}

export async function listStaff(tenantId: string, activeOnly = false) {
  return prisma.staff.findMany({
    where: { tenantId, ...(activeOnly ? { active: true } : {}) },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { services: true, workingHours: true },
  });
}

export async function getStaff(tenantId: string, staffId: string) {
  return prisma.staff.findFirst({
    where: { id: staffId, tenantId },
    include: { services: true, workingHours: true },
  });
}

export async function listStaffForService(tenantId: string, serviceId: string) {
  return prisma.staff.findMany({
    where: {
      tenantId,
      active: true,
      services: { some: { serviceId } },
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { workingHours: true },
  });
}

export async function listWorkingHours(tenantId: string, staffId?: string) {
  return prisma.workingHours.findMany({
    where: { tenantId, ...(staffId ? { staffId } : {}) },
    orderBy: [{ dayOfWeek: "asc" }, { startMinute: "asc" }],
  });
}

export async function listHolidays(tenantId: string, from?: Date, to?: Date) {
  return prisma.holiday.findMany({
    where: {
      tenantId,
      ...(from || to
        ? {
            date: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          }
        : {}),
    },
    orderBy: { date: "asc" },
  });
}

export async function listCustomers(tenantId: string, query?: string) {
  return prisma.customer.findMany({
    where: {
      tenantId,
      ...(query
        ? {
            OR: [
              { name: { contains: query, mode: "insensitive" } },
              { phone: { contains: query } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { bookings: true } },
      bookings: {
        where: { status: { in: ["CONFIRMED", "COMPLETED"] } },
        orderBy: { startAt: "desc" },
        take: 1,
        select: { startAt: true },
      },
    },
  });
}

export async function getCustomer(tenantId: string, customerId: string) {
  return prisma.customer.findFirst({
    where: { id: customerId, tenantId },
    include: {
      bookings: {
        include: { service: true, staff: true },
        orderBy: { startAt: "desc" },
      },
    },
  });
}

export async function findCustomerByPhone(tenantId: string, phone: string) {
  return prisma.customer.findUnique({ where: { tenantId_phone: { tenantId, phone } } });
}

export async function upsertCustomer(tenantId: string, input: { name: string; phone: string; email?: string }) {
  return prisma.customer.upsert({
    where: { tenantId_phone: { tenantId, phone: input.phone } },
    create: { tenantId, name: input.name, phone: input.phone, email: input.email || null },
    update: { name: input.name, ...(input.email ? { email: input.email } : {}) },
  });
}

type BookingFilters = {
  from?: Date;
  to?: Date;
  status?: BookingStatus[];
  staffId?: string;
  serviceId?: string;
  query?: string;
  take?: number;
};

export async function listBookings(tenantId: string, filters: BookingFilters = {}) {
  const { from, to, status, staffId, serviceId, query, take = 200 } = filters;
  return prisma.booking.findMany({
    where: {
      tenantId,
      ...(from || to
        ? {
            startAt: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          }
        : {}),
      ...(status?.length ? { status: { in: status } } : {}),
      ...(staffId ? { staffId } : {}),
      ...(serviceId ? { serviceId } : {}),
      ...(query
        ? {
            OR: [
              { customer: { name: { contains: query, mode: "insensitive" } } },
              { customer: { phone: { contains: query } } },
              { publicToken: query },
            ],
          }
        : {}),
    },
    include: bookingInclude,
    orderBy: { startAt: "asc" },
    take,
  });
}

export async function getBooking(tenantId: string, bookingId: string) {
  return prisma.booking.findFirst({
    where: { id: bookingId, tenantId },
    include: bookingInclude,
  });
}

export async function getBookingByToken(token: string) {
  return prisma.booking.findUnique({
    where: { publicToken: token },
    include: { ...bookingInclude, tenant: true },
  });
}

export async function listBookingsForStaffRange(tenantId: string, staffIds: string[], from: Date, to: Date) {
  return prisma.booking.findMany({
    where: {
      tenantId,
      staffId: { in: staffIds },
      status: { in: ["CONFIRMED", "PENDING_PAYMENT", "COMPLETED"] },
      blockStart: { lt: to },
      blockEnd: { gt: from },
    },
    select: {
      id: true,
      staffId: true,
      startAt: true,
      endAt: true,
      blockStart: true,
      blockEnd: true,
      status: true,
      paymentDueAt: true,
    },
  });
}

export async function listMessages(
  tenantId: string,
  filters: { status?: MessageStatus[]; kind?: string; take?: number } = {},
) {
  return prisma.message.findMany({
    where: {
      tenantId,
      ...(filters.status?.length ? { status: { in: filters.status } } : {}),
      ...(filters.kind ? { kind: filters.kind as never } : {}),
    },
    include: { customer: true, booking: { include: { service: true } } },
    orderBy: [{ createdAt: "desc" }],
    take: filters.take ?? 100,
  });
}

export async function getCustomerInsights(tenantId: string, customerId: string) {
  const [total, noShows, completed, last] = await Promise.all([
    prisma.booking.count({ where: { tenantId, customerId } }),
    prisma.booking.count({ where: { tenantId, customerId, status: "NO_SHOW" } }),
    prisma.booking.count({ where: { tenantId, customerId, status: "COMPLETED" } }),
    prisma.booking.findFirst({
      where: { tenantId, customerId },
      orderBy: { startAt: "desc" },
      select: { startAt: true },
    }),
  ]);
  return { total, noShows, completed, lastVisit: last?.startAt ?? null };
}
