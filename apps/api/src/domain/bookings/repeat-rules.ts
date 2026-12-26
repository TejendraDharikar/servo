import { addDays, parseCalendarDate, toCalendarString } from "../values/calendar-date.js";
import { zonedParts, zonedTimeToInstant } from "../values/zoned-time.js";
import { ValidationError } from "../errors/validation.error.js";
import { MIN_NOTICE_MINUTES } from "../scheduling/availability.js";

/** How often a job can repeat, in weeks. */
export const REPEAT_EVERY_WEEKS = [1, 2, 4] as const;
export type RepeatEveryWeeks = (typeof REPEAT_EVERY_WEEKS)[number];

const DAY_MS = 86_400_000;
/** Enough steps for a weekly job to run for ten years. */
const MAX_STEPS = 600;

export function assertRepeatEveryWeeks(value: number): asserts value is RepeatEveryWeeks {
  if (!(REPEAT_EVERY_WEEKS as readonly number[]).includes(value)) {
    throw new ValidationError("Choose to repeat every week, every 2 weeks or every 4 weeks.");
  }
}

/**
 * When the next job of a repeat goes: the first job's weekday and clock time (in `timeZone`, so
 * it stays put when the clocks change), a whole number of intervals after it. It must be at least
 * half an interval after `current` (the job just done or cancelled, which may have been moved),
 * so two jobs don't land close together, and leave the usual notice from `now`.
 */
export function nextRepeatAt(
  series: { anchorAt: Date; everyWeeks: RepeatEveryWeeks },
  current: Date,
  now: Date,
  timeZone: string,
): Date {
  const stepDays = series.everyWeeks * 7;
  const earliest = Math.max(current.getTime() + (stepDays * DAY_MS) / 2, now.getTime() + MIN_NOTICE_MINUTES * 60_000);
  const { date, minute } = zonedParts(series.anchorAt, timeZone);
  const anchorDay = parseCalendarDate(date)!;
  // Skip the whole intervals that are certainly too early, then step to the first that isn't.
  let step = Math.max(1, Math.floor((earliest - series.anchorAt.getTime()) / (stepDays * DAY_MS)) - 1);
  for (let tries = 0; tries < MAX_STEPS; tries++, step++) {
    const at = zonedTimeToInstant(toCalendarString(addDays(anchorDay, step * stepDays)), minute, timeZone);
    if (at.getTime() >= earliest) return at;
  }
  throw new Error("No next time for the repeat");
}
