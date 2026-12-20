import type { AvailabilityRepository, SchedulingSettings } from "../../ports/availability.port.js";
import type { BookingActor } from "../../../domain/entities/booking.entity.js";
import { loadSchedule } from "../availability/availability.use-cases.js";
import { slotProblem, type DayHours } from "../../../domain/scheduling/availability.js";
import { zonedParts } from "../../../domain/values/zoned-time.js";
import { ConflictError } from "../../../domain/errors/conflict.error.js";
import { ValidationError } from "../../../domain/errors/validation.error.js";

const DAY_MS = 86_400_000;

/**
 * Refuses a job time unless it is inside the provider's hours (and the service's, if it has
 * its own), not on their time off, and not over a job they've accepted. `exceptBookingId`'s own
 * time doesn't count as taken: it's the booking being moved. Messages are worded for `viewer`.
 */
export async function assertProviderIsFree(
  availability: AvailabilityRepository,
  scheduling: SchedulingSettings,
  job: { providerId: string; scheduledAt: Date; durationMinutes: number },
  serviceHours: DayHours[] | null,
  viewer: BookingActor,
  exceptBookingId?: string,
): Promise<void> {
  const ends = new Date(job.scheduledAt.getTime() + job.durationMinutes * 60_000);
  const schedule = await loadSchedule(
    availability,
    job.providerId,
    scheduling,
    { from: new Date(job.scheduledAt.getTime() - DAY_MS), to: new Date(ends.getTime() + DAY_MS) },
    zonedParts(job.scheduledAt, scheduling.timeZone).date,
    serviceHours,
    exceptBookingId,
  );
  const mine = viewer === "provider";
  switch (slotProblem(schedule, job.scheduledAt, job.durationMinutes)) {
    case "away":
      throw new ValidationError(
        mine ? "You're away that day. Choose another date." : "The provider is away that day. Choose another date.",
      );
    case "outside-hours":
      throw new ValidationError(
        mine
          ? "That's outside your hours for this service. Choose one of the times offered."
          : "The provider doesn't take jobs at that time. Choose one of the times offered.",
      );
    case "taken":
      throw new ConflictError(
        mine ? "You have another job at that time. Choose another time." : "That time has just been taken. Choose another time.",
      );
  }
}
