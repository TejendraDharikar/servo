/**
 * Wall-clock times in an IANA time zone ("Asia/Kathmandu"), worked out with Intl so
 * daylight saving and odd offsets (+05:45) are handled without a date library.
 */

const MINUTE_MS = 60_000;

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** The calendar day, weekday and minute of the day that `instant` shows on a clock in `timeZone`. */
export function zonedParts(instant: Date, timeZone: string): { date: string; weekday: number; minute: number } {
  const parts = Object.fromEntries(
    formatterFor(timeZone)
      .formatToParts(instant)
      .map((part) => [part.type, part.value]),
  );
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  return {
    date,
    weekday: weekdayOf(date),
    minute: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

/** 0 = Sunday ... 6 = Saturday, for a "YYYY-MM-DD" day (the same everywhere). */
export function weekdayOf(date: string): number {
  return new Date(`${date}T00:00:00.000Z`).getUTCDay();
}

/** How far `timeZone` is ahead of UTC at `instant`, in milliseconds. */
function offsetMs(instant: Date, timeZone: string): number {
  const { date, minute } = zonedParts(instant, timeZone);
  const seconds = instant.getUTCSeconds() * 1000 + instant.getUTCMilliseconds();
  const asIfUtc = Date.parse(`${date}T00:00:00.000Z`) + minute * MINUTE_MS + seconds;
  return asIfUtc - instant.getTime();
}

/**
 * The instant a clock in `timeZone` shows `minuteOfDay` on `date` ("YYYY-MM-DD").
 * A time skipped by daylight saving doesn't exist: the result then shows another clock time
 * (check with zonedParts). A time that happens twice gives the first.
 */
export function zonedTimeToInstant(date: string, minuteOfDay: number, timeZone: string): Date {
  const wallClock = Date.parse(`${date}T00:00:00.000Z`) + minuteOfDay * MINUTE_MS;
  // Guess with the offset at that moment in UTC, then correct with the offset at the guess.
  const guess = wallClock - offsetMs(new Date(wallClock), timeZone);
  return new Date(wallClock - offsetMs(new Date(guess), timeZone));
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}
