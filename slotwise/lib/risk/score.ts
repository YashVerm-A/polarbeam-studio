import type { RiskLevel } from "@prisma/client";

export type RiskInput = {
  priorNoShows: number;
  priorCompleted: number;
  leadTimeHours: number;
  dayOfWeek: number;
  startHour: number;
  isFirstTime: boolean;
  priorCancellations?: number;
};

export type RiskResult = {
  score: number;
  level: RiskLevel;
  reasons: string[];
};

/**
 * Transparent rule-based no-show scorer. The interface is deliberately small
 * so it can be replaced by a trained model later without touching callers.
 *
 * The score is computed before payment. A requested deposit is a mitigation
 * applied afterwards, not evidence that the customer has already paid.
 *
 * Signals and weights:
 *   history no-show ratio        up to 40
 *   first-time customer             14
 *   short lead time (<12h)          12
 *   same-day lead time (<24h)        6
 *   very long lead time (>14d)       8
 *   Monday                           6
 *   Friday                           4
 *   early (<10am)                    5
 *   evening (>=6pm)                  7
 *   three or more completed         -8
 *   prior cancellation(s)     up to 6 (2 each)
 *
 * Thresholds: HIGH at 45+, MEDIUM at 25–44, LOW below 25.
 * A first-time, last-minute Friday-evening booking lands at Medium; High is
 * reserved for a bad history combined with a risky slot, or a customer whose
 * no-show ratio is already severe.
 */
export function scoreBookingRisk(input: RiskInput): RiskResult {
  const reasons: string[] = [];
  let score = 0;

  if (input.isFirstTime) {
    score += 14;
    reasons.push("first visit");
  }

  const priorTotal = input.priorNoShows + input.priorCompleted;
  if (priorTotal > 0) {
    const ratio = input.priorNoShows / priorTotal;
    const points = Math.round(ratio * 40);
    if (points > 0) {
      score += points;
      reasons.push(`${input.priorNoShows} prior no-show${input.priorNoShows === 1 ? "" : "s"}`);
    }
  }

  if (input.leadTimeHours < 12) {
    score += 12;
    reasons.push("last-minute booking");
  } else if (input.leadTimeHours < 24) {
    score += 6;
    reasons.push("same-day booking");
  } else if (input.leadTimeHours > 24 * 14) {
    score += 8;
    reasons.push("booked far ahead");
  }

  if (input.dayOfWeek === 1) {
    score += 6;
    reasons.push("Monday slot");
  } else if (input.dayOfWeek === 5) {
    score += 4;
    reasons.push("Friday slot");
  }

  if (input.startHour < 10) {
    score += 5;
    reasons.push("early morning slot");
  } else if (input.startHour >= 18) {
    score += 7;
    reasons.push("evening slot");
  }

  if (input.priorCompleted >= 3) {
    score -= 8;
    reasons.push("repeat customer");
  }

  if (input.priorCancellations && input.priorCancellations > 0) {
    score += Math.min(6, input.priorCancellations * 2);
    reasons.push("prior cancellations");
  }

  const clamped = Math.max(0, Math.min(100, score));
  const level: RiskLevel = clamped >= 45 ? "HIGH" : clamped >= 25 ? "MEDIUM" : "LOW";

  return { score: clamped, level, reasons };
}

export function riskLabel(level: RiskLevel) {
  if (level === "HIGH") return "High risk";
  if (level === "MEDIUM") return "Medium risk";
  return "Low risk";
}

export function riskBadgeVariant(level: RiskLevel): "danger" | "warning" | "success" {
  if (level === "HIGH") return "danger";
  if (level === "MEDIUM") return "warning";
  return "success";
}

/** High-risk bookings require at least this deposit, even if the tenant takes none. */
export const HIGH_RISK_MIN_DEPOSIT_PERCENT = 20;
