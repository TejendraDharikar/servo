/**
 * Calendar days ("YYYY-MM-DD") for rentals. They are held as Dates at UTC midnight, which
 * is how Postgres `date` columns come back, so comparisons never depend on the server's
 * time zone.
 */

const DAY_MS = 86_400_000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Parses "YYYY-MM-DD"; null if it isn't a real calendar day (e.g. 2026-02-30). */
export function parseCalendarDate(value: string): Date | null {
  if (!ISO_DATE.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || toCalendarString(date) !== value ? null : date;
}

export function toCalendarString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Today's date in UTC, at midnight. */
export function startOfUtcDay(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

/** Same day of the month, `months` later; clamped to the month's last day (Jan 31 + 1 = Feb 28). */
export function addMonths(date: Date, months: number): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay)));
}

export function daysBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / DAY_MS);
}

/** Whole months from `from` to `to`, or null if `to` isn't exactly that many months later. */
export function wholeMonthsBetween(from: Date, to: Date): number | null {
  const estimate =
    (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + (to.getUTCMonth() - from.getUTCMonth());
  return estimate > 0 && addMonths(from, estimate).getTime() === to.getTime() ? estimate : null;
}

export function formatCalendarDate(date: Date): string {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}
