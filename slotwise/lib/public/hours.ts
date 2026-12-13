import type { WorkingHours } from "@prisma/client";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function minutesLabel(minutes: number) {
  const h24 = Math.floor(minutes / 60);
  const m = minutes % 60;
  const suffix = h24 >= 12 ? "pm" : "am";
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h}${m ? `:${String(m).padStart(2, "0")}` : ""} ${suffix}`;
}

function compressDays(days: number[]) {
  const sorted = [...new Set(days)].sort((a, b) => a - b);
  if (sorted.length === 0) return "";
  const ranges: number[][] = [];
  let current: number[] = [sorted[0]!];
  for (const day of sorted.slice(1)) {
    if (day === current[current.length - 1]! + 1) current.push(day);
    else {
      ranges.push(current);
      current = [day];
    }
  }
  ranges.push(current);
  return ranges
    .map((range) => (range.length > 1 ? `${DAYS[range[0]!]}–${DAYS[range[range.length - 1]!]}` : DAYS[range[0]!]))
    .join(", ");
}

/**
 * Collapse every staff member's hours into one public opening-hours summary.
 * Identical ranges are deduped and overlapping ranges are merged, so the page
 * shows "Tue–Sat · 10 am–8 pm" rather than repeating "10 am–8 pm" per stylist.
 */
export function hoursSummary(hours: WorkingHours[]) {
  if (hours.length === 0) return "Hours on request";

  const byDay = new Map<number, [number, number][]>();
  for (const row of hours) {
    const ranges = byDay.get(row.dayOfWeek) ?? [];
    const exists = ranges.some(([start, end]) => start === row.startMinute && end === row.endMinute);
    if (!exists) ranges.push([row.startMinute, row.endMinute]);
    byDay.set(row.dayOfWeek, ranges);
  }

  const byDayLabel = new Map<number, string>();
  for (const [day, ranges] of byDay) {
    const sorted = [...ranges].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const merged: [number, number][] = [];
    for (const range of sorted) {
      const last = merged[merged.length - 1];
      if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
      else merged.push([range[0], range[1]]);
    }
    byDayLabel.set(day, merged.map(([start, end]) => `${minutesLabel(start)}–${minutesLabel(end)}`).join(", "));
  }

  const groups = new Map<string, number[]>();
  for (const [day, label] of byDayLabel) {
    const days = groups.get(label) ?? [];
    days.push(day);
    groups.set(label, days);
  }

  const open = [...groups.entries()]
    .map(([label, days]) => `${compressDays(days)} · ${label}`)
    .join(" · ");
  const closed = DAYS.map((_, index) => index).filter((day) => !byDay.has(day));
  return `${open}${closed.length ? ` · Closed ${compressDays(closed)}` : ""}`;
}
