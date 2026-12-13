import {
  addDays,
  differenceInMinutes,
  format,
  parse,
  startOfDay,
} from "date-fns";
import { formatInTimeZone, fromZonedTime, toZonedTime } from "date-fns-tz";

export const DEFAULT_TZ = "Asia/Kolkata";

/** YYYY-MM-DD in the tenant's timezone. */
export function dayKey(date: Date, timeZone = DEFAULT_TZ) {
  return formatInTimeZone(date, timeZone, "yyyy-MM-dd");
}

export function todayKey(timeZone = DEFAULT_TZ) {
  return dayKey(new Date(), timeZone);
}

export function addDaysToKey(key: string, days: number) {
  const date = parse(key, "yyyy-MM-dd", new Date());
  return format(addDays(date, days), "yyyy-MM-dd");
}

export function weekdayOfKey(key: string) {
  const date = parse(key, "yyyy-MM-dd", new Date());
  return date.getDay();
}

/** Build a UTC instant from a local date key and minutes after midnight. */
export function localDateTimeToUtc(key: string, minutes: number, timeZone = DEFAULT_TZ) {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const local = `${key}T${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}:00`;
  return fromZonedTime(local, timeZone);
}

/** Minutes after midnight for a UTC instant in the tenant timezone. */
export function minutesOfDay(date: Date, timeZone = DEFAULT_TZ) {
  const zoned = toZonedTime(date, timeZone);
  return zoned.getHours() * 60 + zoned.getMinutes();
}

export function timeLabel(date: Date, timeZone = DEFAULT_TZ) {
  return formatInTimeZone(date, timeZone, "h:mm a");
}

export function timeLabel24(date: Date, timeZone = DEFAULT_TZ) {
  return formatInTimeZone(date, timeZone, "HH:mm");
}

export function dateLabel(date: Date, timeZone = DEFAULT_TZ, pattern = "EEE, d MMM") {
  return formatInTimeZone(date, timeZone, pattern);
}

export function longDateLabel(date: Date, timeZone = DEFAULT_TZ) {
  return formatInTimeZone(date, timeZone, "EEEE, d MMMM yyyy");
}

export function minutesLabel(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}

export function startOfDayUtc(key: string, timeZone = DEFAULT_TZ) {
  return localDateTimeToUtc(key, 0, timeZone);
}

export function endOfDayUtc(key: string, timeZone = DEFAULT_TZ) {
  return localDateTimeToUtc(addDaysToKey(key, 1), 0, timeZone);
}

/** Inclusive list of day keys from start to end. */
export function dayKeyRange(startKey: string, endKey: string) {
  const out: string[] = [];
  let cursor = startKey;
  let guard = 0;
  while (cursor <= endKey && guard < 400) {
    out.push(cursor);
    cursor = addDaysToKey(cursor, 1);
    guard += 1;
  }
  return out;
}

/** Whole days between two instants, floored. */
export function daysBetween(a: Date, b: Date) {
  return Math.floor(differenceInMinutes(b, a) / (60 * 24));
}

/** Convert a javascript Date to a local-day key without timezone surprises. */
export function keyFromLocalDate(date: Date) {
  return format(startOfDay(date), "yyyy-MM-dd");
}

export function parseKeyAsUtcNoon(key: string) {
  return new Date(`${key}T12:00:00.000Z`);
}
