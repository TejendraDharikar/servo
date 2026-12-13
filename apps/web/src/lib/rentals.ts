import type { RoomType, StayType } from "@servo/contracts";

export const ROOM_TYPE_LABEL: Record<RoomType, string> = {
  PRIVATE_ROOM: "Private room",
  SHARED_ROOM: "Shared room",
  ENTIRE_PLACE: "Entire place",
};

export const STAY_TYPE_LABEL: Record<StayType, string> = {
  MONTHLY: "Monthly",
  NIGHTLY: "Nightly",
};

/** Longest minimum stay a host can set, and the longest stay a renter can ask for. */
export const MAX_STAY: Record<StayType, number> = { MONTHLY: 24, NIGHTLY: 90 };

/** "/month" or "/night" after a price. */
export function perUnit(stayType: StayType): string {
  return stayType === "MONTHLY" ? "/month" : "/night";
}

/** "3 months", "1 night" */
export function stayLength(stayType: StayType, count: number): string {
  const unit = stayType === "MONTHLY" ? "month" : "night";
  return `${count} ${unit}${count === 1 ? "" : "s"}`;
}

/** "2027-01-01" -> "Jan 1, 2027" (calendar days, never shifted by time zone). */
export function formatDay(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Today in the visitor's time zone, as "YYYY-MM-DD". */
export function todayLocal(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

/** Same day of the month, `months` later, clamped to the month's end (matches the API). */
export function addMonthsToDay(day: string, months: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay))).toISOString().slice(0, 10);
}

export function nightsBetween(start: string, end: string): number {
  return Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000);
}

/** The later of two "YYYY-MM-DD" days. */
export function laterDay(a: string, b: string): string {
  return a > b ? a : b;
}

/** The deposit in rent terms: "1 month's rent", "2.5 months' rent", "3 nights". Null when it isn't a clean ratio. */
export function depositInRent(deposit: number, price: number, stayType: StayType): string | null {
  if (deposit <= 0 || price <= 0) return null;
  const ratio = Math.round((deposit / price) * 10) / 10;
  if (ratio < 0.5) return null;
  const amount = Number.isInteger(ratio) ? String(ratio) : ratio.toFixed(1);
  if (stayType === "NIGHTLY") return `${amount} ${ratio === 1 ? "night" : "nights"}`;
  return `${amount} ${ratio === 1 ? "month's" : "months'"} rent`;
}

/** The page explaining deposits and agreements. */
export const RENTING_GUIDE_HREF = "/rooms/guide";
