import { describe, expect, it } from "vitest";
import { generateSlots } from "@/lib/booking/slots";

const IST = "Asia/Kolkata";
const dateKey = "2026-12-15"; // Tuesday
const now = new Date("2026-12-14T06:00:00.000Z");

const service = { durationMin: 45, bufferBeforeMin: 10, bufferAfterMin: 15 };

const staff = [
  {
    id: "staff-a",
    name: "Aisha",
    workingHours: [{ dayOfWeek: 2, startMinute: 600, endMinute: 1140 }],
  },
];

function generate(overrides: Partial<Parameters<typeof generateSlots>[0]> = {}) {
  return generateSlots({
    dateKey,
    timeZone: IST,
    slotIntervalMin: 15,
    service,
    staff,
    existing: [],
    now,
    minLeadMinutes: 60,
    ...overrides,
  });
}

describe("generateSlots", () => {
  it("generates starts inside working hours including buffers", () => {
    const slots = generate();

    expect(slots[0].startAt).toBe("2026-12-15T04:45:00.000Z"); // 10:15 IST
    expect(slots[0].endAt).toBe("2026-12-15T05:30:00.000Z"); // 45 min later
    expect(slots.at(-1)?.startAt).toBe("2026-12-15T12:30:00.000Z"); // 18:00 IST
    expect(slots).toHaveLength(32);
  });

  it("returns nothing when the business is closed that weekday", () => {
    const slots = generate({ staff: [{ ...staff[0], workingHours: [{ dayOfWeek: 1, startMinute: 600, endMinute: 1140 }] }] });
    expect(slots).toEqual([]);
  });

  it("removes slots blocked by an existing booking and its buffers", () => {
    const existing = [
      {
        staffId: "staff-a",
        blockStart: new Date("2026-12-15T06:20:00.000Z"), // 11:50 IST
        blockEnd: new Date("2026-12-15T07:15:00.000Z"), // 12:45 IST
        status: "CONFIRMED",
      },
    ];
    const slots = generate({ existing });
    const starts = slots.map((slot) => slot.startAt);

    expect(starts).not.toContain("2026-12-15T06:30:00.000Z"); // 12:00
    expect(starts).not.toContain("2026-12-15T07:00:00.000Z"); // 12:30
    expect(starts).not.toContain("2026-12-15T07:15:00.000Z"); // 12:45 touches buffer end
    expect(starts).toContain("2026-12-15T07:30:00.000Z"); // 13:00
  });

  it("ignores an unpaid hold whose 15 minute window has expired", () => {
    const existing = [
      {
        staffId: "staff-a",
        blockStart: new Date("2026-12-15T04:35:00.000Z"),
        blockEnd: new Date("2026-12-15T05:45:00.000Z"),
        status: "PENDING_PAYMENT",
        paymentDueAt: new Date("2026-12-14T05:05:00.000Z"),
      },
    ];
    const starts = generate({ existing }).map((slot) => slot.startAt);
    expect(starts).toContain("2026-12-15T04:45:00.000Z");
  });

  it("keeps an active pending-payment hold", () => {
    const existing = [
      {
        staffId: "staff-a",
        blockStart: new Date("2026-12-15T04:35:00.000Z"),
        blockEnd: new Date("2026-12-15T05:45:00.000Z"),
        status: "PENDING_PAYMENT",
        paymentDueAt: new Date("2026-12-14T07:00:00.000Z"),
      },
    ];
    const starts = generate({ existing }).map((slot) => slot.startAt);
    expect(starts).not.toContain("2026-12-15T04:45:00.000Z");
  });

  it("respects business and staff holidays", () => {
    expect(generate({ holidays: [{ dateKey, staffId: null }] })).toEqual([]);
    expect(generate({ holidays: [{ dateKey, staffId: "staff-a" }] })).toEqual([]);
    expect(generate({ holidays: [{ dateKey: "2026-12-08", staffId: "staff-a" }] })).toHaveLength(32);
  });

  it("enforces the lead-time cutoff in the business timezone", () => {
    const slots = generate({ now: new Date("2026-12-15T05:00:00.000Z") }); // 10:30 IST
    expect(slots[0].startAt).toBe("2026-12-15T06:00:00.000Z"); // 11:30 IST
  });

  it("falls back to another staff member for the same start time", () => {
    const existing = [
      {
        staffId: "staff-a",
        blockStart: new Date("2026-12-15T04:35:00.000Z"),
        blockEnd: new Date("2026-12-15T05:45:00.000Z"),
        status: "CONFIRMED",
      },
    ];
    const slots = generate({
      existing,
      staff: [staff[0], { id: "staff-b", name: "Rohan", workingHours: staff[0].workingHours }],
    });
    const first = slots.find((slot) => slot.startAt === "2026-12-15T04:45:00.000Z");
    expect(first?.staffId).toBe("staff-b");
  });

  it("caps the number of returned slots", () => {
    expect(generate({ maxSlots: 5 })).toHaveLength(5);
  });
});
