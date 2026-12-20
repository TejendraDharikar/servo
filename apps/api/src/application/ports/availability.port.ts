import type { BusyPeriod, DayHours, TimeOffPeriod } from "../../domain/scheduling/availability.js";

export interface StoredSchedule {
  /** The provider's own weekly hours, or null if they have never saved any. */
  hours: DayHours[] | null;
  /** Time off ending on or after `timeOffFrom`, soonest first. */
  timeOff: TimeOffPeriod[];
  /** Accepted and started jobs overlapping `busyBetween`. */
  busy: BusyPeriod[];
}

export interface ScheduleQuery {
  busyBetween: { from: Date; to: Date };
  /** A calendar day (UTC midnight), like TimeOffPeriod's dates. */
  timeOffFrom: Date;
  /** A booking whose own time doesn't count as busy: the one being moved. */
  exceptBookingId?: string;
}

export interface AvailabilityRepository {
  getSchedule(providerId: string, query: ScheduleQuery): Promise<StoredSchedule>;
  /** Replaces the provider's weekly hours (an empty list means no working days). */
  replaceHours(providerId: string, hours: DayHours[]): Promise<void>;
  addTimeOff(providerId: string, period: TimeOffPeriod): Promise<void>;
  /** False if the provider has no time off with that id. */
  removeTimeOff(providerId: string, id: string): Promise<boolean>;
}

/** Where provider hours live and what "now" is (tests pass a fixed clock). */
export interface SchedulingSettings {
  /** IANA time zone that working hours and calendar days are in. */
  timeZone: string;
  now?: () => Date;
}
