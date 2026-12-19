import { addDays, parseCalendarDate, toCalendarString } from "../values/calendar-date.js";
import { zonedParts, zonedTimeToInstant } from "../values/zoned-time.js";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** A job reminder goes out up to this long before the job... */
export const JOB_REMINDER_LEAD_MS = DAY_MS;
/** ...but not this close to it (when the reminder job was down, it's too late to help). */
export const JOB_REMINDER_MIN_LEAD_MS = HOUR_MS;
/** Move-in reminders go out from this time of day (in the app's time zone) on the day before. */
export const MOVE_IN_REMINDER_FROM_MINUTE = 9 * 60;
/** Review reminders go out this long after a job is done or a stay ends... */
export const REVIEW_NUDGE_AFTER_MS = 3 * DAY_MS;
/** ...and only for ones finished within this long, so turning reminders on doesn't email about old jobs. */
export const REVIEW_NUDGE_UNTIL_MS = 7 * DAY_MS;

export interface ReminderWindows {
  /** Jobs starting in this window get their reminder, if they were booked at least a day ahead. */
  jobs: { from: Date; to: Date };
  /** Stays moving in on `day` get their reminder, if requested before the day before began. Null before 9:00. */
  moveIn: { day: string; requestedBefore: Date } | null;
  /** Jobs completed, or stays ended, in this window get a review reminder. */
  reviews: { from: Date; to: Date };
}

/** What's due at `now`. The reminder job runs hourly; each reminder is sent once. */
export function reminderWindows(now: Date, timeZone: string): ReminderWindows {
  const at = now.getTime();
  const local = zonedParts(now, timeZone);
  const tomorrow = toCalendarString(addDays(parseCalendarDate(local.date)!, 1));
  return {
    jobs: { from: new Date(at + JOB_REMINDER_MIN_LEAD_MS), to: new Date(at + JOB_REMINDER_LEAD_MS) },
    moveIn:
      local.minute >= MOVE_IN_REMINDER_FROM_MINUTE
        ? { day: tomorrow, requestedBefore: zonedTimeToInstant(local.date, 0, timeZone) }
        : null,
    reviews: { from: new Date(at - REVIEW_NUDGE_UNTIL_MS), to: new Date(at - REVIEW_NUDGE_AFTER_MS) },
  };
}
