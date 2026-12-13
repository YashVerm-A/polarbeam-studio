import { describe, expect, it } from "vitest";
import { HIGH_RISK_MIN_DEPOSIT_PERCENT, riskBadgeVariant, riskLabel, scoreBookingRisk } from "@/lib/risk/score";

describe("scoreBookingRisk", () => {
  it("scores a first-time, last-minute Friday evening booking as medium", () => {
    const result = scoreBookingRisk({
      priorNoShows: 0,
      priorCompleted: 0,
      priorCancellations: 0,
      leadTimeHours: 6,
      dayOfWeek: 5,
      startHour: 19,
      isFirstTime: true,
    });

    expect(result.score).toBe(37);
    expect(result.level).toBe("MEDIUM");
    expect(result.reasons).toEqual(
      expect.arrayContaining(["first visit", "last-minute booking", "Friday slot", "evening slot"]),
    );
  });

  it("raises a bad-history customer with a risky slot to high", () => {
    const result = scoreBookingRisk({
      priorNoShows: 2,
      priorCompleted: 2,
      priorCancellations: 1,
      leadTimeHours: 4,
      dayOfWeek: 1,
      startHour: 19,
      isFirstTime: false,
    });

    // 20 history + 12 last-minute + 6 Monday + 7 evening + 2 cancellations
    expect(result.score).toBe(47);
    expect(result.level).toBe("HIGH");
    expect(result.reasons).toContain("2 prior no-shows");
    expect(result.reasons).toContain("prior cancellations");
  });

  it("rewards loyal repeat customers", () => {
    const result = scoreBookingRisk({
      priorNoShows: 0,
      priorCompleted: 5,
      priorCancellations: 0,
      leadTimeHours: 72,
      dayOfWeek: 3,
      startHour: 14,
      isFirstTime: false,
    });

    expect(result.score).toBe(0);
    expect(result.level).toBe("LOW");
    expect(result.reasons).toContain("repeat customer");
  });

  it("never goes below zero or above one hundred", () => {
    const low = scoreBookingRisk({
      priorNoShows: 0,
      priorCompleted: 50,
      priorCancellations: 0,
      leadTimeHours: 48,
      dayOfWeek: 3,
      startHour: 14,
      isFirstTime: false,
    });
    expect(low.score).toBe(0);

    const high = scoreBookingRisk({
      priorNoShows: 25,
      priorCompleted: 1,
      priorCancellations: 10,
      leadTimeHours: 1,
      dayOfWeek: 1,
      startHour: 20,
      isFirstTime: true,
    });
    expect(high.score).toBe(83);
    expect(high.score).toBeLessThanOrEqual(100);
    expect(high.level).toBe("HIGH");
  });

  it("treats the exact threshold boundaries as medium and high", () => {
    // first visit 14 + <24h 6 + Monday 6 = 26 -> medium
    const medium = scoreBookingRisk({
      priorNoShows: 0,
      priorCompleted: 0,
      leadTimeHours: 20,
      dayOfWeek: 1,
      startHour: 14,
      isFirstTime: true,
    });
    expect(medium.score).toBe(26);
    expect(medium.level).toBe("MEDIUM");

    // first visit 14 + last-minute 12 + Monday 6 + evening 7 + cancellations 6 = 45 -> high
    const high = scoreBookingRisk({
      priorNoShows: 0,
      priorCompleted: 0,
      priorCancellations: 3,
      leadTimeHours: 6,
      dayOfWeek: 1,
      startHour: 19,
      isFirstTime: true,
    });
    expect(high.score).toBe(45);
    expect(high.level).toBe("HIGH");
  });

  it("exposes stable display helpers and the minimum high-risk deposit", () => {
    expect(riskLabel("HIGH")).toBe("High risk");
    expect(riskLabel("MEDIUM")).toBe("Medium risk");
    expect(riskLabel("LOW")).toBe("Low risk");
    expect(riskBadgeVariant("HIGH")).toBe("danger");
    expect(riskBadgeVariant("MEDIUM")).toBe("warning");
    expect(riskBadgeVariant("LOW")).toBe("success");
    expect(HIGH_RISK_MIN_DEPOSIT_PERCENT).toBe(20);
  });
});
