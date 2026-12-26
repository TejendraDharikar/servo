import { ValidationError } from "../errors/validation.error.js";
import { addDays, daysBetween, parseCalendarDate, toCalendarString } from "../values/calendar-date.js";
import { weekdayOf, zonedParts, zonedTimeToInstant } from "../values/zoned-time.js";

/**
 * When a provider can take a job. A job fits if it starts and ends inside one of that
 * weekday's working windows (in the app's time zone), the day isn't time off, and it doesn't
 * overlap a job the provider has already accepted. Pending requests don't hold time: the
 * provider picks one. A day can have several windows, e.g. 8:00–12:00 and 13:00–18:00 for a
 * lunch break; a job can't span the break.
 */

/** One working window on a weekday, in minutes after midnight. A day may have several. */
export interface DayHours {
  /** 0 = Sunday ... 6 = Saturday */
  weekday: number;
  startMinute: number;
  endMinute: number;
}

/** Days off; both days included, held as UTC midnight like other calendar days. */
export interface TimeOffPeriod {
  id: string;
  startDate: Date;
  endDate: Date;
  note: string | null;
}

/** Time already taken by an accepted or started job. */
export interface BusyPeriod {
  start: Date;
  end: Date;
}

export interface Schedule {
  timeZone: string;
  hours: readonly DayHours[];
  timeOff: readonly TimeOffPeriod[];
  busy: readonly BusyPeriod[];
}

export const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

const DAY_MINUTES = 24 * 60;
const MINUTE_MS = 60_000;

/** Start times offered to customers are this far apart. */
export const SLOT_STEP_MINUTES = 30;
/** The soonest a customer is offered a start time. */
export const MIN_NOTICE_MINUTES = 60;
/** How far ahead customers can book (same limit as Booking). */
export const MAX_DAYS_AHEAD = 365;

export const MIN_JOB_MINUTES = 30;
export const MAX_JOB_MINUTES = 600;
export const DEFAULT_JOB_MINUTES = 120;

/** Until a provider saves their own hours, they take jobs from 8:00 to 20:00 every day. */
export const DEFAULT_HOURS: readonly DayHours[] = WEEKDAY_NAMES.map((_, weekday) => ({
  weekday,
  startMinute: 8 * 60,
  endMinute: 20 * 60,
}));

/** Working windows a day can have, e.g. morning, afternoon and evening, plus one spare. */
export const MAX_WINDOWS_PER_DAY = 4;

const TIME_OFF_NOTE_MAX = 200;
const TIME_OFF_MAX_DAYS = 365;

/** A service or booking length: quarter hours from 30 minutes to 10 hours. */
export function assertValidJobLength(minutes: number): void {
  if (
    !Number.isInteger(minutes) ||
    minutes < MIN_JOB_MINUTES ||
    minutes > MAX_JOB_MINUTES ||
    minutes % 15 !== 0
  ) {
    throw new ValidationError("Job length must be between 30 minutes and 10 hours, in steps of 15 minutes.");
  }
}

/** 13 * 60 + 30 -> "13:30". */
export function formatMinute(minute: number): string {
  return `${Math.floor(minute / 60)}:${String(minute % 60).padStart(2, "0")}`;
}

/**
 * Checks a week of working windows (on the quarter hour, at least half an hour long, at most
 * four a day, not overlapping) and sorts them, Sunday first and earliest first. Windows that
 * touch (12:00–13:00 and 13:00–17:00) become one, so a job can run across the join.
 */
export function normalizeWeeklyHours(hours: readonly DayHours[]): DayHours[] {
  const onQuarterHour = (m: number) => Number.isInteger(m) && m >= 0 && m <= DAY_MINUTES && m % 15 === 0;
  for (const { weekday, startMinute, endMinute } of hours) {
    if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) {
      throw new ValidationError("Weekdays go from 0 (Sunday) to 6 (Saturday).");
    }
    const name = WEEKDAY_NAMES[weekday];
    if (!onQuarterHour(startMinute) || !onQuarterHour(endMinute)) {
      throw new ValidationError(`${name}: times must be on the hour or a quarter past, to, or half past.`);
    }
    if (endMinute - startMinute < MIN_JOB_MINUTES) {
      throw new ValidationError(`${name}: finish at least 30 minutes after you start.`);
    }
  }

  const sorted = [...hours]
    .map(({ weekday, startMinute, endMinute }) => ({ weekday, startMinute, endMinute }))
    .sort((a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute);
  const result: DayHours[] = [];
  for (const window of sorted) {
    const previous = result.at(-1);
    if (previous?.weekday === window.weekday && window.startMinute <= previous.endMinute) {
      if (window.startMinute < previous.endMinute) {
        const show = (w: DayHours) => `${formatMinute(w.startMinute)}–${formatMinute(w.endMinute)}`;
        throw new ValidationError(`${WEEKDAY_NAMES[window.weekday]}: ${show(previous)} and ${show(window)} overlap.`);
      }
      previous.endMinute = window.endMinute;
      continue;
    }
    result.push(window);
  }
  for (let weekday = 0; weekday < 7; weekday++) {
    if (result.filter((w) => w.weekday === weekday).length > MAX_WINDOWS_PER_DAY) {
      throw new ValidationError(`${WEEKDAY_NAMES[weekday]}: at most ${MAX_WINDOWS_PER_DAY} working windows a day.`);
    }
  }
  return result;
}

/**
 * The times two weekly schedules share, e.g. a service's own hours inside the provider's
 * working hours: Monday 9:00–17:00 and Monday 12:00–20:00 give Monday 12:00–17:00.
 */
export function intersectHours(a: readonly DayHours[], b: readonly DayHours[]): DayHours[] {
  const shared: DayHours[] = [];
  for (const x of a) {
    for (const y of b) {
      if (x.weekday !== y.weekday) continue;
      const startMinute = Math.max(x.startMinute, y.startMinute);
      const endMinute = Math.min(x.endMinute, y.endMinute);
      if (endMinute > startMinute) shared.push({ weekday: x.weekday, startMinute, endMinute });
    }
  }
  return shared.sort((p, q) => p.weekday - q.weekday || p.startMinute - q.startMinute);
}

/** Checks new time off: real days, in order, not already over, at most a year long. */
export function newTimeOff(input: {
  id: string;
  startDate: string;
  endDate: string;
  note?: string | null;
  today: string;
}): TimeOffPeriod {
  const start = parseCalendarDate(input.startDate);
  const end = parseCalendarDate(input.endDate);
  if (!start || !end) throw new ValidationError("Enter real dates.");
  if (end < start) throw new ValidationError("The last day off can't be before the first.");
  if (input.endDate < input.today) throw new ValidationError("That time off is already over.");
  if (daysBetween(start, end) >= TIME_OFF_MAX_DAYS) throw new ValidationError("Time off can be at most a year at once.");
  const note = input.note?.trim() || null;
  if (note && note.length > TIME_OFF_NOTE_MAX) {
    throw new ValidationError(`Keep the note under ${TIME_OFF_NOTE_MAX} characters.`);
  }
  return { id: input.id, startDate: start, endDate: end, note };
}

function isAway(timeOff: readonly TimeOffPeriod[], date: string): boolean {
  return timeOff.some((t) => toCalendarString(t.startDate) <= date && date <= toCalendarString(t.endDate));
}

export type SlotProblem = "outside-hours" | "away" | "taken";

/** Why a job of `durationMinutes` starting at `start` doesn't fit, or null when it does. */
export function slotProblem(schedule: Schedule, start: Date, durationMinutes: number): SlotProblem | null {
  const { date, weekday, minute } = zonedParts(start, schedule.timeZone);
  if (isAway(schedule.timeOff, date)) return "away";
  const fitsAWindow = schedule.hours.some(
    (h) => h.weekday === weekday && minute >= h.startMinute && minute + durationMinutes <= h.endMinute,
  );
  if (!fitsAWindow) return "outside-hours";
  const end = new Date(start.getTime() + durationMinutes * MINUTE_MS);
  if (schedule.busy.some((busy) => busy.start < end && busy.end > start)) return "taken";
  return null;
}

export type DayStatus = "open" | "full" | "closed" | "away" | "past";

/** Start times a customer can choose on `date` ("YYYY-MM-DD", in the schedule's time zone). */
export function dayAvailability(
  schedule: Schedule,
  date: string,
  durationMinutes: number,
  now: Date,
): { status: DayStatus; slots: Date[] } {
  if (date < zonedParts(now, schedule.timeZone).date) return { status: "past", slots: [] };
  if (isAway(schedule.timeOff, date)) return { status: "away", slots: [] };
  const windows = schedule.hours.filter((h) => h.weekday === weekdayOf(date));
  if (windows.length === 0) return { status: "closed", slots: [] };

  const earliest = now.getTime() + MIN_NOTICE_MINUTES * MINUTE_MS;
  const slots: Date[] = [];
  // Each window offers its own start times, from its opening (e.g. 13:15 after a break).
  for (const window of windows) {
    for (let minute = window.startMinute; minute + durationMinutes <= window.endMinute; minute += SLOT_STEP_MINUTES) {
      const start = zonedTimeToInstant(date, minute, schedule.timeZone);
      if (start.getTime() < earliest) continue;
      // A clock time skipped by daylight saving lands on another minute: leave it out.
      if (zonedParts(start, schedule.timeZone).minute !== minute) continue;
      if (slotProblem(schedule, start, durationMinutes) === null) slots.push(start);
    }
  }
  slots.sort((a, b) => a.getTime() - b.getTime());
  return { status: slots.length > 0 ? "open" : "full", slots };
}

/** The UTC instants covering every clock time on `date` in `timeZone`, with a day's margin. */
export function dayRange(date: string, timeZone: string): { from: Date; to: Date } {
  const day = parseCalendarDate(date)!;
  return {
    from: zonedTimeToInstant(toCalendarString(addDays(day, -1)), 0, timeZone),
    to: zonedTimeToInstant(toCalendarString(addDays(day, 2)), 0, timeZone),
  };
}

/**
 * The first start time a job of `durationMinutes` can have on any of `days` ("YYYY-MM-DD",
 * in order), by the same rules as booking; null if every day is closed, away or full.
 */
export function firstFreeStart(schedule: Schedule, days: readonly string[], durationMinutes: number, now: Date): Date | null {
  for (const day of days) {
    const { slots } = dayAvailability(schedule, day, durationMinutes, now);
    if (slots.length > 0) return slots[0];
  }
  return null;
}
