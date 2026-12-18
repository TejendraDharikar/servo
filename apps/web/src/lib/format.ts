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
