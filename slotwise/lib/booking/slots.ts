import { localDateTimeToUtc, minutesOfDay, weekdayOfKey } from "@/lib/time";

export type WorkingWindow = {
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
};

export type SlotStaff = {
  id: string;
  name: string;
  workingHours: WorkingWindow[];
};

export type ExistingBlock = {
  staffId: string;
  blockStart: Date;
  blockEnd: Date;
  status?: string;
  paymentDueAt?: Date | null;
};

export type Holiday = {
  dateKey: string;
  staffId?: string | null;
};

export type ServiceTiming = {
  durationMin: number;
  bufferBeforeMin: number;
  bufferAfterMin: number;
};

export type GenerateSlotsInput = {
  dateKey: string;
  timeZone: string;
  slotIntervalMin: number;
  service: ServiceTiming;
  staff: SlotStaff[];
  existing: ExistingBlock[];
  holidays?: Holiday[];
  now: Date;
  minLeadMinutes?: number;
  maxSlots?: number;
};

export type AvailableSlot = {
  startAt: string;
  endAt: string;
  staffId: string;
  staffName: string;
};

function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number) {
  return aStart < bEnd && aEnd > bStart;
}

/**
 * Pure slot generator. All candidate starts are built in the business timezone
 * and converted back to UTC; existing bookings are compared as instants.
 */
export function generateSlots(input: GenerateSlotsInput): AvailableSlot[] {
  const {
    dateKey,
    timeZone,
    slotIntervalMin,
    service,
    staff,
    existing,
    holidays = [],
    now,
    minLeadMinutes = 60,
    maxSlots = 60,
  } = input;

  const dayOfWeek = weekdayOfKey(dateKey);
  const leadCutoff = now.getTime() + minLeadMinutes * 60_000;
  const businessHoliday = holidays.some((holiday) => !holiday.staffId && holiday.dateKey === dateKey);
  if (businessHoliday) return [];

  const activeStaff = staff.filter(
    (member) => !holidays.some((holiday) => holiday.staffId === member.id && holiday.dateKey === dateKey),
  );

  const byTime = new Map<number, AvailableSlot>();

  for (const member of activeStaff) {
    const windows = member.workingHours.filter((window) => window.dayOfWeek === dayOfWeek);
    if (windows.length === 0) continue;

    const blocks = existing
      .filter((block) => block.staffId === member.id)
      .filter((block) => {
        if (block.status === "PENDING_PAYMENT" && block.paymentDueAt && block.paymentDueAt.getTime() < now.getTime()) {
          return false;
        }
        return true;
      });

    for (const window of windows) {
      const firstStart = Math.max(
        window.startMinute + service.bufferBeforeMin,
        alignUp(window.startMinute + service.bufferBeforeMin, slotIntervalMin),
      );

      for (
        let startMinute = firstStart;
        startMinute + service.durationMin + service.bufferAfterMin <= window.endMinute;
        startMinute += slotIntervalMin
      ) {
        const startAt = localDateTimeToUtc(dateKey, startMinute, timeZone);
        const endAt = localDateTimeToUtc(dateKey, startMinute + service.durationMin, timeZone);
        const blockStart = localDateTimeToUtc(dateKey, startMinute - service.bufferBeforeMin, timeZone);
        const blockEnd = localDateTimeToUtc(dateKey, startMinute + service.durationMin + service.bufferAfterMin, timeZone);

        if (startAt.getTime() < leadCutoff) continue;

        const conflicts = blocks.some((block) =>
          overlaps(blockStart.getTime(), blockEnd.getTime(), block.blockStart.getTime(), block.blockEnd.getTime()),
        );
        if (conflicts) continue;

        const key = startAt.getTime();
        if (!byTime.has(key)) {
          byTime.set(key, {
            startAt: startAt.toISOString(),
            endAt: endAt.toISOString(),
            staffId: member.id,
            staffName: member.name,
          });
        }
        if (byTime.size >= maxSlots) break;
      }
    }
  }

  return [...byTime.values()].sort((a, b) => a.startAt.localeCompare(b.startAt));
}

function alignUp(minutes: number, interval: number) {
  return Math.ceil(minutes / interval) * interval;
}

export function isSlotWithinWorkingHours(
  dateKey: string,
  startAt: Date,
  timeZone: string,
  service: ServiceTiming,
  windows: WorkingWindow[],
) {
  const dayOfWeek = weekdayOfKey(dateKey);
  const startMinute = minutesOfDay(startAt, timeZone);
  const endMinute = startMinute + service.durationMin;
  return windows
    .filter((window) => window.dayOfWeek === dayOfWeek)
    .some(
      (window) =>
        startMinute - service.bufferBeforeMin >= window.startMinute &&
        endMinute + service.bufferAfterMin <= window.endMinute,
    );
}
