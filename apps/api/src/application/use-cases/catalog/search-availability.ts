import { SEARCH_AVAILABILITY_DAYS, type SearchTrustFilters } from "@servo/contracts";
import type { AvailabilityRepository, SchedulingSettings } from "../../ports/availability.port.js";
import { loadSchedule } from "../availability/availability.use-cases.js";
import { dayRange, firstFreeStart, intersectHours, type DayHours } from "../../../domain/scheduling/availability.js";
import { addDays, parseCalendarDate, toCalendarString } from "../../../domain/values/calendar-date.js";
import { zonedParts } from "../../../domain/values/zoned-time.js";
import { ValidationError } from "../../../domain/errors/validation.error.js";

/**
 * Search works out free times on the fly, for every service matching the other filters, so it
 * looks at no more than this many. Plenty at Servo's size; a much bigger catalogue would want
 * free times precomputed instead.
 */
export const SEARCH_CANDIDATE_LIMIT = 300;

/** The days search looks for free times on, and whether the searcher asked for those days. */
export interface SearchWindow {
  days: string[];
  /** True when availableFrom was given: results without a free time on those days are left out. */
  filtered: boolean;
}

/** What search needs of a service to find its free times. */
export interface SearchableService {
  id: string;
  providerId: string;
  durationMinutes: number;
  hours: readonly DayHours[] | null;
}

const clock = (settings: SchedulingSettings) => settings.now?.() ?? new Date();

/**
 * The days asked for, or the next 14 when none were. Days already past are left out (a visitor's
 * "today" can be yesterday here, in another time zone); refuses a span that's all in the past or
 * over 14 days.
 */
export function searchWindow(filters: SearchTrustFilters, settings: SchedulingSettings): SearchWindow {
  const today = zonedParts(clock(settings), settings.timeZone).date;
  if (!filters.availableFrom) {
    if (filters.availableTo) throw new ValidationError("Choose the first day too.", [{ path: ["availableFrom"], message: "Choose the first day too." }]);
    return { days: daysFrom(today, SEARCH_AVAILABILITY_DAYS), filtered: false };
  }
  const asked = filters.availableFrom;
  const to = filters.availableTo ?? asked;
  if (!parseCalendarDate(asked) || !parseCalendarDate(to)) throw new ValidationError("Choose real dates.");
  if (to < asked) throw new ValidationError("The last day can't be before the first.", [{ path: ["availableTo"], message: "The last day can't be before the first." }]);
  if (to < today) {
    throw new ValidationError("Choose today or a later day.", [{ path: ["availableFrom"], message: "Choose today or a later day." }]);
  }
  const from = asked < today ? today : asked;
  const days = daysBetween(from, to);
  if (days.length > SEARCH_AVAILABILITY_DAYS) {
    const message = `Search up to ${SEARCH_AVAILABILITY_DAYS} days at a time.`;
    throw new ValidationError(message, [{ path: ["availableTo"], message }]);
  }
  return { days, filtered: true };
}

/**
 * The first time each service can be booked on the window's days, by the same rules as the
 * booking form. Each provider's schedule is read once, however many of their services there are.
 */
export async function nextFreeTimes(
  availability: AvailabilityRepository,
  settings: SchedulingSettings,
  services: readonly SearchableService[],
  window: SearchWindow,
): Promise<Map<string, Date | null>> {
  const result = new Map<string, Date | null>();
  if (services.length === 0 || window.days.length === 0) return result;
  const now = clock(settings);
  const busyBetween = {
    from: dayRange(window.days[0], settings.timeZone).from,
    to: dayRange(window.days.at(-1)!, settings.timeZone).to,
  };
  const byProvider = new Map<string, SearchableService[]>();
  for (const service of services) {
    byProvider.set(service.providerId, [...(byProvider.get(service.providerId) ?? []), service]);
  }
  await Promise.all(
    [...byProvider].map(async ([providerId, theirs]) => {
      const schedule = await loadSchedule(availability, providerId, settings, busyBetween, window.days[0]);
      for (const service of theirs) {
        const hours = service.hours ? intersectHours(schedule.hours, service.hours) : schedule.hours;
        result.set(service.id, firstFreeStart({ ...schedule, hours }, window.days, service.durationMinutes, now));
      }
    }),
  );
  return result;
}

function daysFrom(first: string, count: number): string[] {
  const start = parseCalendarDate(first)!;
  return Array.from({ length: count }, (_, i) => toCalendarString(addDays(start, i)));
}

function daysBetween(from: string, to: string): string[] {
  const days: string[] = [];
  // Stops one past the limit: enough to tell the span is too long.
  for (let day = from; day <= to && days.length <= SEARCH_AVAILABILITY_DAYS; day = toCalendarString(addDays(parseCalendarDate(day)!, 1))) {
    days.push(day);
  }
  return days;
}
