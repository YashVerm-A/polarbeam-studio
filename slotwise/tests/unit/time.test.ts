import { describe, expect, it } from "vitest";
import {
  addDaysToKey,
  dayKey,
  dayKeyRange,
  endOfDayUtc,
  localDateTimeToUtc,
  minutesOfDay,
  startOfDayUtc,
  timeLabel,
  weekdayOfKey,
} from "@/lib/time";

const IST = "Asia/Kolkata";

describe("Asia/Kolkata time helpers", () => {
  it("converts local minutes to UTC instants", () => {
    expect(localDateTimeToUtc("2026-12-15", 615, IST).toISOString()).toBe("2026-12-15T04:45:00.000Z");
    expect(localDateTimeToUtc("2026-12-15", 0, IST).toISOString()).toBe("2026-12-14T18:30:00.000Z");
  });

  it("derives the Indian calendar day even when UTC is still the previous day", () => {
    const lateUtc = new Date("2026-12-15T20:00:00.000Z"); // 01:30 IST on the 16th
    expect(dayKey(lateUtc, IST)).toBe("2026-12-16");
    expect(minutesOfDay(lateUtc, IST)).toBe(90);
    expect(timeLabel(lateUtc, IST)).toBe("1:30 AM");
  });

  it("builds day boundaries and weekday numbers for the tenant timezone", () => {
    expect(startOfDayUtc("2026-12-15", IST).toISOString()).toBe("2026-12-14T18:30:00.000Z");
    expect(endOfDayUtc("2026-12-15", IST).toISOString()).toBe("2026-12-15T18:30:00.000Z");
    expect(weekdayOfKey("2026-12-15")).toBe(2); // Tuesday
  });

  it("adds days and expands inclusive ranges without UTC drift", () => {
    expect(addDaysToKey("2026-12-31", 1)).toBe("2027-01-01");
    expect(dayKeyRange("2026-12-30", "2027-01-02")).toEqual([
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
  });
});
