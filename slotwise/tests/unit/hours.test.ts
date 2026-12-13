import { describe, expect, it } from "vitest";
import type { WorkingHours } from "@prisma/client";
import { hoursSummary } from "@/lib/public/hours";

function row(dayOfWeek: number, startMinute: number, endMinute: number, staffId = "a"): WorkingHours {
  return {
    id: `${staffId}-${dayOfWeek}-${startMinute}-${endMinute}`,
    tenantId: "tenant",
    staffId,
    dayOfWeek,
    startMinute,
    endMinute,
  };
}

describe("public opening hours", () => {
  it("dedupes the same shift across every staff member", () => {
    const hours = [2, 3, 4, 5, 6].flatMap((day) => [
      row(day, 600, 1200, "a"),
      row(day, 600, 1200, "b"),
      row(day, 600, 1200, "c"),
    ]);

    expect(hoursSummary(hours)).toBe("Tue–Sat · 10 am–8 pm · Closed Sun–Mon");
  });

  it("merges overlapping staff shifts into one opening window", () => {
    const hours = [1, 2, 3].flatMap((day) => [
      row(day, 600, 1080, "a"),
      row(day, 660, 1200, "b"),
    ]);

    expect(hoursSummary(hours)).toBe("Mon–Wed · 10 am–8 pm · Closed Sun, Thu–Sat");
  });

  it("keeps genuinely split shifts visible", () => {
    const hours = [row(1, 600, 840, "a"), row(1, 1020, 1200, "b")];
    expect(hoursSummary(hours)).toBe("Mon · 10 am–2 pm, 5 pm–8 pm · Closed Sun, Tue–Sat");
  });

  it("groups matching days and reports closed days", () => {
    const hours = [
      row(0, 600, 1080),
      row(2, 600, 1200),
      row(3, 600, 1200),
      row(4, 600, 1200),
      row(5, 600, 1200),
      row(6, 600, 1200),
    ];

    expect(hoursSummary(hours)).toBe("Sun · 10 am–6 pm · Tue–Sat · 10 am–8 pm · Closed Mon");
  });

  it("handles a business with no hours yet", () => {
    expect(hoursSummary([])).toBe("Hours on request");
  });
});
