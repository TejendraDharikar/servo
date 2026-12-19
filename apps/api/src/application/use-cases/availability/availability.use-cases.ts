import { randomUUID } from "node:crypto";
import type {
  AddTimeOffRequest,
  DayHoursDto,
  MyAvailabilityDto,
  ServiceAvailabilityDto,
  TimeOffDto,
} from "@servo/contracts";
import type { UseCase } from "../../common/use-case.interface.js";
import type { AvailabilityRepository, SchedulingSettings } from "../../ports/availability.port.js";
import type { ProviderRepository } from "../../ports/provider-repository.port.js";
import type { ServiceRepository } from "../../ports/service-repository.port.js";
import { requireProviderForUser } from "../providers/require-provider.js";
import {
  DEFAULT_HOURS,
  MAX_DAYS_AHEAD,
  dayAvailability,
  dayRange,
  intersectHours,
  newTimeOff,
  normalizeWeeklyHours,
  type DayHours,
  type Schedule,
  type TimeOffPeriod,
} from "../../../domain/scheduling/availability.js";
import { addDays, parseCalendarDate, toCalendarString } from "../../../domain/values/calendar-date.js";
import { zonedParts, zonedTimeToInstant } from "../../../domain/values/zoned-time.js";
import { ConflictError } from "../../../domain/errors/conflict.error.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";
import { ValidationError } from "../../../domain/errors/validation.error.js";

function clock(settings: SchedulingSettings): Date {
  return settings.now?.() ?? new Date();
}

/** Today's date ("YYYY-MM-DD") on a clock in the app's time zone. */
function todayIn(settings: SchedulingSettings): string {
  return zonedParts(clock(settings), settings.timeZone).date;
}

function toTimeOffDto(period: TimeOffPeriod): TimeOffDto {
  return {
    id: period.id,
    startDate: toCalendarString(period.startDate),
    endDate: toCalendarString(period.endDate),
    note: period.note,
  };
}

/**
 * Builds a provider's schedule for the days that matter to one check. With `serviceHours`,
 * only the times both the provider and that service are available.
 */
export async function loadSchedule(
  availability: AvailabilityRepository,
  providerId: string,
  settings: SchedulingSettings,
  busyBetween: { from: Date; to: Date },
  timeOffFrom: string,
  serviceHours: readonly DayHours[] | null = null,
): Promise<Schedule> {
  const stored = await availability.getSchedule(providerId, {
    busyBetween,
    timeOffFrom: parseCalendarDate(timeOffFrom)!,
  });
  const hours = stored.hours ?? DEFAULT_HOURS;
  return {
    timeZone: settings.timeZone,
    hours: serviceHours ? intersectHours(hours, serviceHours) : hours,
    timeOff: stored.timeOff,
    busy: stored.busy,
  };
}

async function myAvailability(
  availability: AvailabilityRepository,
  providerId: string,
  settings: SchedulingSettings,
): Promise<MyAvailabilityDto> {
  const today = parseCalendarDate(todayIn(settings))!;
  // No jobs are needed here: an empty window returns none.
  const stored = await availability.getSchedule(providerId, {
    busyBetween: { from: today, to: today },
    timeOffFrom: today,
  });
  const hours: DayHoursDto[] = (stored.hours ?? DEFAULT_HOURS).map((day) => ({ ...day }));
  return {
    timeZone: settings.timeZone,
    usesDefaultHours: stored.hours === null,
    hours,
    timeOff: stored.timeOff.map(toTimeOffDto),
  };
}

// ---------- The provider's own schedule ----------

export interface GetMyAvailabilityUseCase extends UseCase<{ userId: string }, MyAvailabilityDto> {}

export class GetMyAvailability implements GetMyAvailabilityUseCase {
  constructor(
    private readonly providers: ProviderRepository,
    private readonly availability: AvailabilityRepository,
    private readonly settings: SchedulingSettings,
  ) {}

  async execute({ userId }: { userId: string }): Promise<MyAvailabilityDto> {
    const provider = await requireProviderForUser(this.providers, userId);
    return myAvailability(this.availability, provider.id, this.settings);
  }
}

export interface SetWorkingHoursUseCase extends UseCase<{ userId: string; hours: DayHours[] }, MyAvailabilityDto> {}

/** Replaces the weekly hours. Jobs already accepted outside the new hours stay booked. */
export class SetWorkingHours implements SetWorkingHoursUseCase {
  constructor(
    private readonly providers: ProviderRepository,
    private readonly availability: AvailabilityRepository,
    private readonly settings: SchedulingSettings,
  ) {}

  async execute({ userId, hours }: { userId: string; hours: DayHours[] }): Promise<MyAvailabilityDto> {
    const provider = await requireProviderForUser(this.providers, userId);
    await this.availability.replaceHours(provider.id, normalizeWeeklyHours(hours));
    return myAvailability(this.availability, provider.id, this.settings);
  }
}

export type AddTimeOffInput = AddTimeOffRequest & { userId: string };

export interface AddTimeOffUseCase extends UseCase<AddTimeOffInput, MyAvailabilityDto> {}

/** Refused while an accepted job falls in those days: the customer is counting on it. */
export class AddTimeOff implements AddTimeOffUseCase {
  constructor(
    private readonly providers: ProviderRepository,
    private readonly availability: AvailabilityRepository,
    private readonly settings: SchedulingSettings,
  ) {}

  async execute({ userId, startDate, endDate, note }: AddTimeOffInput): Promise<MyAvailabilityDto> {
    const provider = await requireProviderForUser(this.providers, userId);
    const period = newTimeOff({ id: randomUUID(), startDate, endDate, note, today: todayIn(this.settings) });

    const { timeZone } = this.settings;
    const from = zonedTimeToInstant(toCalendarString(period.startDate), 0, timeZone);
    const to = zonedTimeToInstant(toCalendarString(addDays(period.endDate, 1)), 0, timeZone);
    const { busy } = await this.availability.getSchedule(provider.id, {
      busyBetween: { from, to },
      timeOffFrom: period.startDate,
    });
    if (busy.length > 0) {
      const jobs = busy.length === 1 ? "an accepted job" : `${busy.length} accepted jobs`;
      throw new ConflictError(`You have ${jobs} on those days. Cancel them first, or choose other days.`);
    }

    await this.availability.addTimeOff(provider.id, period);
    return myAvailability(this.availability, provider.id, this.settings);
  }
}

export interface RemoveTimeOffUseCase extends UseCase<{ userId: string; timeOffId: string }, MyAvailabilityDto> {}

export class RemoveTimeOff implements RemoveTimeOffUseCase {
  constructor(
    private readonly providers: ProviderRepository,
    private readonly availability: AvailabilityRepository,
    private readonly settings: SchedulingSettings,
  ) {}

  async execute({ userId, timeOffId }: { userId: string; timeOffId: string }): Promise<MyAvailabilityDto> {
    const provider = await requireProviderForUser(this.providers, userId);
    if (!(await this.availability.removeTimeOff(provider.id, timeOffId))) throw new NotFoundError("Time off");
    return myAvailability(this.availability, provider.id, this.settings);
  }
}

// ---------- What customers can book ----------

export interface GetServiceAvailabilityUseCase
  extends UseCase<{ serviceId: string; date: string }, ServiceAvailabilityDto> {}

export class GetServiceAvailability implements GetServiceAvailabilityUseCase {
  constructor(
    private readonly services: ServiceRepository,
    private readonly availability: AvailabilityRepository,
    private readonly settings: SchedulingSettings,
  ) {}

  async execute({ serviceId, date }: { serviceId: string; date: string }): Promise<ServiceAvailabilityDto> {
    const service = await this.services.findById(serviceId);
    if (!service || !service.isActive) throw new NotFoundError("Service");

    const day = parseCalendarDate(date);
    if (!day) throw new ValidationError("Choose a real date.");
    const lastDay = toCalendarString(addDays(parseCalendarDate(todayIn(this.settings))!, MAX_DAYS_AHEAD));
    if (date > lastDay) throw new ValidationError(`Bookings can be made up to ${MAX_DAYS_AHEAD} days ahead.`);

    const schedule = await loadSchedule(
      this.availability,
      service.providerId,
      this.settings,
      dayRange(date, this.settings.timeZone),
      date,
      service.hours,
    );
    const { status, slots } = dayAvailability(schedule, date, service.durationMinutes, clock(this.settings));
    return {
      date,
      timeZone: this.settings.timeZone,
      durationMinutes: service.durationMinutes,
      status,
      slots: slots.map((slot) => slot.toISOString()),
    };
  }
}
