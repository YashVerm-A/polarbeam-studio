import { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";

type ServiceInput = {
  name: string;
  description?: string;
  durationMin: number;
  bufferBeforeMin: number;
  bufferAfterMin: number;
  priceInr: number;
  depositPercent?: number | null;
  active: boolean;
  sortOrder: number;
};

type StaffInput = {
  name: string;
  title?: string;
  bio?: string;
  color: string;
  active: boolean;
  sortOrder: number;
  serviceIds: string[];
  hours: { dayOfWeek: number; startMinute: number; endMinute: number }[];
};

type SettingsInput = {
  name: string;
  tagline?: string;
  description?: string;
  brandColor: string;
  phone: string;
  email: string;
  address?: string;
  city?: string;
  slotIntervalMin: number;
  depositPercent: number;
  cancellationWindowHours: number;
  refundPolicy: string;
  whatsappDisplayPhone?: string;
  faqs: { question: string; answer: string }[];
};

export async function createService(tenantId: string, input: ServiceInput) {
  return prisma.service.create({
    data: {
      tenantId,
      name: input.name,
      description: input.description || null,
      durationMin: input.durationMin,
      bufferBeforeMin: input.bufferBeforeMin,
      bufferAfterMin: input.bufferAfterMin,
      priceInr: input.priceInr,
      depositPercent: input.depositPercent ?? null,
      active: input.active,
      sortOrder: input.sortOrder,
    },
  });
}

export async function updateService(tenantId: string, serviceId: string, input: ServiceInput) {
  const existing = await prisma.service.findFirst({ where: { id: serviceId, tenantId } });
  if (!existing) throw new ApiError(404, "Service not found.");
  return prisma.service.update({
    where: { id: serviceId },
    data: {
      name: input.name,
      description: input.description || null,
      durationMin: input.durationMin,
      bufferBeforeMin: input.bufferBeforeMin,
      bufferAfterMin: input.bufferAfterMin,
      priceInr: input.priceInr,
      depositPercent: input.depositPercent ?? null,
      active: input.active,
      sortOrder: input.sortOrder,
    },
  });
}

export async function deleteService(tenantId: string, serviceId: string) {
  const existing = await prisma.service.findFirst({ where: { id: serviceId, tenantId } });
  if (!existing) throw new ApiError(404, "Service not found.");
  const bookingCount = await prisma.booking.count({ where: { tenantId, serviceId } });
  if (bookingCount > 0) {
    throw new ApiError(409, "This service has bookings and cannot be deleted. Deactivate it instead.");
  }
  await prisma.service.delete({ where: { id: serviceId } });
  return { deleted: true };
}

async function assertServicesBelong(tenantId: string, serviceIds: string[]) {
  if (serviceIds.length === 0) return;
  const count = await prisma.service.count({ where: { tenantId, id: { in: serviceIds } } });
  if (count !== new Set(serviceIds).size) {
    throw new ApiError(400, "One of the selected services does not belong to this business.");
  }
}

export async function createStaff(tenantId: string, input: StaffInput) {
  await assertServicesBelong(tenantId, input.serviceIds);
  return prisma.$transaction(async (tx) => {
    const staff = await tx.staff.create({
      data: {
        tenantId,
        name: input.name,
        title: input.title || null,
        bio: input.bio || null,
        color: input.color,
        active: input.active,
        sortOrder: input.sortOrder,
      },
    });

    if (input.serviceIds.length > 0) {
      await tx.staffService.createMany({
        data: input.serviceIds.map((serviceId) => ({ staffId: staff.id, serviceId })),
      });
    }
    if (input.hours.length > 0) {
      await tx.workingHours.createMany({
        data: input.hours.map((hours) => ({ tenantId, staffId: staff.id, ...hours })),
      });
    }
    return staff;
  });
}

export async function updateStaff(tenantId: string, staffId: string, input: StaffInput) {
  const existing = await prisma.staff.findFirst({ where: { id: staffId, tenantId } });
  if (!existing) throw new ApiError(404, "Staff member not found.");
  await assertServicesBelong(tenantId, input.serviceIds);

  return prisma.$transaction(async (tx) => {
    const staff = await tx.staff.update({
      where: { id: staffId },
      data: {
        name: input.name,
        title: input.title || null,
        bio: input.bio || null,
        color: input.color,
        active: input.active,
        sortOrder: input.sortOrder,
      },
    });

    await tx.staffService.deleteMany({ where: { staffId } });
    if (input.serviceIds.length > 0) {
      await tx.staffService.createMany({
        data: input.serviceIds.map((serviceId) => ({ staffId, serviceId })),
      });
    }

    await tx.workingHours.deleteMany({ where: { staffId, tenantId } });
    if (input.hours.length > 0) {
      await tx.workingHours.createMany({
        data: input.hours.map((hours) => ({ tenantId, staffId, ...hours })),
      });
    }
    return staff;
  });
}

export async function deleteStaff(tenantId: string, staffId: string) {
  const existing = await prisma.staff.findFirst({ where: { id: staffId, tenantId } });
  if (!existing) throw new ApiError(404, "Staff member not found.");
  const bookingCount = await prisma.booking.count({ where: { tenantId, staffId } });
  if (bookingCount > 0) {
    throw new ApiError(409, "This staff member has bookings and cannot be deleted. Deactivate them instead.");
  }
  await prisma.staff.delete({ where: { id: staffId } });
  return { deleted: true };
}

export async function updateSettings(tenantId: string, input: SettingsInput) {
  return prisma.tenant.update({
    where: { id: tenantId },
    data: {
      name: input.name,
      tagline: input.tagline || null,
      description: input.description || null,
      brandColor: input.brandColor,
      phone: input.phone,
      email: input.email,
      address: input.address || null,
      city: input.city || null,
      slotIntervalMin: input.slotIntervalMin,
      depositPercent: input.depositPercent,
      cancellationWindowHours: input.cancellationWindowHours,
      refundPolicy: input.refundPolicy,
      whatsappDisplayPhone: input.whatsappDisplayPhone || null,
      faqs: input.faqs as Prisma.InputJsonValue,
    },
  });
}

export async function createHoliday(
  tenantId: string,
  input: { dateKey: string; staffId?: string; reason?: string },
) {
  if (input.staffId) {
    const staff = await prisma.staff.findFirst({ where: { id: input.staffId, tenantId } });
    if (!staff) throw new ApiError(400, "Staff member not found for this business.");
  }

  const date = new Date(`${input.dateKey}T00:00:00.000Z`);
  const existing = await prisma.holiday.findFirst({
    where: { tenantId, date, staffId: input.staffId ?? null },
  });
  if (existing) return existing;

  return prisma.holiday.create({
    data: {
      tenantId,
      date,
      staffId: input.staffId ?? null,
      reason: input.reason || null,
    },
  });
}

export async function deleteHoliday(tenantId: string, holidayId: string) {
  const existing = await prisma.holiday.findFirst({ where: { id: holidayId, tenantId } });
  if (!existing) throw new ApiError(404, "Holiday not found.");
  await prisma.holiday.delete({ where: { id: holidayId } });
  return { deleted: true };
}
