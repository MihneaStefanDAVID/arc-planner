import {
  addDays,
  addMinutes,
  differenceInCalendarDays,
  differenceInMinutes,
  format,
  isSameDay,
  parse,
  parseISO,
  startOfDay,
  startOfWeek,
} from "date-fns";

/**
 * ---------------------------------------------------------------------------
 * DATE/TIME STRATEGY (see also lib/recurrence.ts)
 * ---------------------------------------------------------------------------
 * - Task.scheduledDate is a plain local calendar date 'YYYY-MM-DD'. It has no
 *   timezone: it answers "which day does this belong to", nothing more.
 * - Task.scheduledTime is a plain local wall-clock time 'HH:MM', paired with
 *   scheduledDate. It is a *preference*, not a hard instant.
 * - Task.deadlineAt and Event.startAt/endAt are real instants, stored as
 *   ISO-8601 UTC strings. They are constructed from local wall-clock input
 *   using the JS Date constructor (which interprets y/m/d/h/m as local time)
 *   and serialized with .toISOString().
 * - Event.allDayDate is a plain local date, analogous to Task.scheduledDate.
 * - This is a single-device, local-first app: "local" always means the
 *   timezone of the machine running the app. Recurrence expansion is done in
 *   floating wall-clock space so that "every day at 9am" reads as 9am local
 *   even across a DST transition — see lib/recurrence.ts.
 * ---------------------------------------------------------------------------
 */

export const DATE_FMT = "yyyy-MM-dd";

export function todayLocalDate(): string {
  return format(new Date(), DATE_FMT);
}

export function toLocalDateString(d: Date): string {
  return format(d, DATE_FMT);
}

export function parseLocalDate(dateStr: string): Date {
  return parse(dateStr, DATE_FMT, new Date());
}

/** Combine a local date + optional local time into a real UTC instant (ISO string). */
export function combineLocalDateTimeToUTC(dateStr: string, timeStr?: string | null): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (timeStr) {
    const [h, mi] = timeStr.split(":").map(Number);
    return new Date(y, m - 1, d, h, mi, 0, 0).toISOString();
  }
  return new Date(y, m - 1, d, 0, 0, 0, 0).toISOString();
}

/** Extract local {date, time} wall-clock parts from a UTC instant. */
export function utcToLocalParts(isoUtc: string): { date: string; time: string } {
  const d = parseISO(isoUtc);
  return { date: format(d, DATE_FMT), time: format(d, "HH:mm") };
}

export function formatTime(isoUtcOrDate: string | Date, timeFormat: "24h" | "12h" = "24h"): string {
  const d = typeof isoUtcOrDate === "string" ? parseISO(isoUtcOrDate) : isoUtcOrDate;
  return format(d, timeFormat === "24h" ? "HH:mm" : "h:mm a");
}

export function formatLocalTimeStr(time: string, timeFormat: "24h" | "12h" = "24h"): string {
  if (timeFormat === "24h") return time;
  const [h, m] = time.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export function durationMinutes(startAt: string, endAt: string): number {
  return differenceInMinutes(parseISO(endAt), parseISO(startAt));
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function isToday(dateStr: string): boolean {
  return dateStr === todayLocalDate();
}

export function isPastDate(dateStr: string): boolean {
  return dateStr < todayLocalDate();
}

export function daysBetween(a: string, b: string): number {
  return differenceInCalendarDays(parseLocalDate(b), parseLocalDate(a));
}

export function addDaysToLocalDate(dateStr: string, days: number): string {
  return toLocalDateString(addDays(parseLocalDate(dateStr), days));
}

export function weekDays(anchor: Date, weekStart: "monday" | "sunday"): Date[] {
  const start = startOfWeek(anchor, { weekStartsOn: weekStart === "monday" ? 1 : 0 });
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function isSameLocalDay(d: Date, dateStr: string): boolean {
  return isSameDay(d, parseLocalDate(dateStr));
}

export function shiftInstantByDays(isoUtc: string, days: number): string {
  return addDays(parseISO(isoUtc), days).toISOString();
}

export function shiftInstantByMinutes(isoUtc: string, minutes: number): string {
  return addMinutes(parseISO(isoUtc), minutes).toISOString();
}

export function startOfLocalDay(dateStr: string): Date {
  return startOfDay(parseLocalDate(dateStr));
}

export function nowIso(): string {
  return new Date().toISOString();
}

/** Default date/start/end for a fresh "New Event", rounded to the next slotMinutes mark. */
export function defaultNewEventTimes(durationMinutes = 60, slotMinutes = 30): { date: string; startTime: string; endTime: string } {
  const now = new Date();
  now.setMinutes(Math.ceil(now.getMinutes() / slotMinutes) * slotMinutes, 0, 0);
  const end = new Date(now.getTime() + durationMinutes * 60000);
  return {
    date: toLocalDateString(now),
    startTime: format(now, "HH:mm"),
    endTime: format(end, "HH:mm"),
  };
}
