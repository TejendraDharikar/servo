const wholeDollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const withCents = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 });

/** 139 -> "$139", 49.5 -> "$49.50" */
export function formatPrice(value: number): string {
  return Number.isInteger(value) ? wholeDollars.format(value) : withCents.format(value);
}

export function formatMonthYear(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** "Today, 2:30 PM", "Tomorrow, 9:00 AM" or "Tue, Jun 2, 9:00 AM", on this device's clock. */
export function formatNextFree(iso: string, now = new Date()): string {
  const at = new Date(iso);
  const time = at.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const dayOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((dayOf(at) - dayOf(now)) / 86_400_000);
  if (days === 0) return `Today, ${time}`;
  if (days === 1) return `Tomorrow, ${time}`;
  return `${at.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}, ${time}`;
}

/** "Just now", "5 min ago", "3 hr ago", "Yesterday", "4 days ago", then "Dec 16". */
export function formatAgo(iso: string, now = new Date()): string {
  const minutes = Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** 30 -> "30 min", 60 -> "1 hr", 90 -> "1 hr 30 min", 480 -> "8 hrs" */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const hourPart = hours === 0 ? "" : hours === 1 ? "1 hr" : `${hours} hrs`;
  if (!rest) return hourPart;
  return hourPart ? `${hourPart} ${rest} min` : `${rest} min`;
}

/** "9:30 AM" on a clock in `timeZone`. */
export function formatClockTime(iso: string, timeZone?: string): string {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone });
}

/** "Tue, Jun 2" for a "YYYY-MM-DD" calendar day. */
export function formatCalendarDay(date: string, options: Intl.DateTimeFormatOptions = {}): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
    ...options,
  });
}

/** Minutes after midnight -> "09:30" (for <input type="time">) and back. */
export const minutesToTime = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

export function timeToMinutes(time: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** A time zone's short name for people ("Asia/Kathmandu" -> "Kathmandu"). */
export function timeZoneLabel(timeZone: string): string {
  return timeZone === "UTC" ? "UTC" : (timeZone.split("/").pop() ?? timeZone).replace(/_/g, " ");
}

const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * A service's own hours, days with the same times together, Monday first:
 * ["Mon, Wed: 10:00–16:00", "Sat: 9:00–12:00, 13:00–15:00"].
 */
export function formatWeeklyHours(hours: { weekday: number; startMinute: number; endMinute: number }[]): string[] {
  const clock = (m: number) => (m >= 24 * 60 ? "24:00" : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`);
  const byTimes = new Map<string, number[]>();
  for (const weekday of [1, 2, 3, 4, 5, 6, 0]) {
    const times = hours
      .filter((h) => h.weekday === weekday)
      .sort((a, b) => a.startMinute - b.startMinute)
      .map((h) => `${clock(h.startMinute)}–${clock(h.endMinute)}`)
      .join(", ");
    if (times) byTimes.set(times, [...(byTimes.get(times) ?? []), weekday]);
  }
  return [...byTimes].map(([times, days]) => `${days.map((d) => SHORT_DAYS[d]).join(", ")}: ${times}`);
}
