import { ApiError } from "@/lib/auth-guard";
import { generateSlots, type AvailableSlot } from "@/lib/booking/slots";
import {
  getService,
  getStaff,
  getTenantBySlug,
  listBookingsForStaffRange,
  listHolidays,
  listStaffForService,
} from "@/lib/repositories";
import { dayKey, endOfDayUtc, startOfDayUtc } from "@/lib/time";
import type { Service, Tenant, WorkingHours } from "@prisma/client";

export type AvailabilityResult = {
  tenant: Tenant;
  service: Service;
  dateKey: string;
  timezone: string;
  slots: AvailableSlot[];
};

export async function getAvailability(
  input: { slug: string; serviceId: string; dateKey: string; staffId?: string },
  options: { now?: Date } = {},
): Promise<AvailabilityResult> {
  const now = options.now ?? new Date();
  const tenant = await getTenantBySlug(input.slug);
  if (!tenant) throw new ApiError(404, "Business not found.");

  const service = await getService(tenant.id, input.serviceId);
  if (!service || !service.active) throw new ApiError(404, "Service not found.");

  let staff: { id: string; name: string; workingHours: WorkingHours[] }[] = [];

  if (input.staffId) {
    const member = await getStaff(tenant.id, input.staffId);
    if (!member || !member.active) throw new ApiError(404, "Staff member not found.");
    if (!member.services.some((assignment) => assignment.serviceId === service.id)) {
      throw new ApiError(400, "This staff member does not offer that service.");
    }
    staff = [{ id: member.id, name: member.name, workingHours: member.workingHours }];
  } else {
    const members = await listStaffForService(tenant.id, service.id);
    staff = members.map((member) => ({ id: member.id, name: member.name, workingHours: member.workingHours }));
  }

  const dayStart = startOfDayUtc(input.dateKey, tenant.timezone);
  const dayEnd = endOfDayUtc(input.dateKey, tenant.timezone);

  const holidayRows = await listHolidays(
    tenant.id,
    new Date(dayStart.getTime() - 36 * 60 * 60_000),
    new Date(dayEnd.getTime() + 36 * 60 * 60_000),
  );
  const holidays = holidayRows
    .filter((row) => {
      const rowKey = row.date.toISOString().slice(0, 10);
      return rowKey === input.dateKey;
    })
    .map((row) => ({ dateKey: input.dateKey, staffId: row.staffId }));

  const existing =
    staff.length > 0
      ? await listBookingsForStaffRange(
          tenant.id,
          staff.map((member) => member.id),
          new Date(dayStart.getTime() - 24 * 60 * 60_000),
          new Date(dayEnd.getTime() + 24 * 60 * 60_000),
        )
      : [];

  const slots = generateSlots({
    dateKey: input.dateKey,
    timeZone: tenant.timezone,
    slotIntervalMin: tenant.slotIntervalMin,
    service,
    staff,
    existing: existing.map((booking) => ({
      staffId: booking.staffId,
      blockStart: booking.blockStart,
      blockEnd: booking.blockEnd,
      status: booking.status,
      paymentDueAt: booking.paymentDueAt,
    })),
    holidays,
    now,
  });

  return { tenant, service, dateKey: input.dateKey, timezone: tenant.timezone, slots };
}

export function assertSlotAvailable(slots: AvailableSlot[], startAt: Date) {
  const match = slots.find((slot) => new Date(slot.startAt).getTime() === startAt.getTime());
  if (!match) {
    throw new ApiError(409, "That time is no longer available. Please pick another slot.");
  }
  return match;
}

export function localDateKeyFor(date: Date, timeZone: string) {
  return dayKey(date, timeZone);
}
