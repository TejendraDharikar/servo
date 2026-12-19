import { randomUUID } from "node:crypto";
import type { BookingDto, CreateBookingRequest } from "@servo/contracts";
import { noNotifications, type Notifications } from "../../notifications/notifier.js";
import type { UseCase } from "../../common/use-case.interface.js";
import type { BookingRepository } from "../../ports/booking-repository.port.js";
import type { BookingQueryService } from "../../ports/booking-query.port.js";
import type { ServiceRepository } from "../../ports/service-repository.port.js";
import type { AvailabilityRepository, SchedulingSettings } from "../../ports/availability.port.js";
import { loadSchedule } from "../availability/availability.use-cases.js";
import { Booking } from "../../../domain/entities/booking.entity.js";
import { slotProblem, type DayHours } from "../../../domain/scheduling/availability.js";
import { zonedParts } from "../../../domain/values/zoned-time.js";
import { ConflictError } from "../../../domain/errors/conflict.error.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";
import { ValidationError } from "../../../domain/errors/validation.error.js";
import { withAllowedActions } from "./booking-access.js";

const DAY_MS = 86_400_000;

export type CreateBookingInput = Omit<CreateBookingRequest, "scheduledAt"> & {
  userId: string;
  scheduledAt: Date;
};

export interface CreateBookingUseCase extends UseCase<CreateBookingInput, BookingDto> {}

export class CreateBooking implements CreateBookingUseCase {
  constructor(
    private readonly services: ServiceRepository,
    private readonly bookings: BookingRepository,
    private readonly bookingQueries: BookingQueryService,
    private readonly availability: AvailabilityRepository,
    private readonly scheduling: SchedulingSettings,
    private readonly notifications: Notifications = noNotifications,
  ) {}

  async execute({ userId, serviceId, scheduledAt, address, details }: CreateBookingInput): Promise<BookingDto> {
    const service = await this.services.findById(serviceId);
    if (!service) throw new NotFoundError("Service");
    if (!service.isActive) {
      throw new ValidationError("This service isn't taking bookings right now.");
    }

    const booking = Booking.request({
      id: randomUUID(),
      customerId: userId,
      providerId: service.providerId,
      serviceId: service.id,
      scheduledAt,
      address,
      details,
      price: service.price,
      durationMinutes: service.durationMinutes,
      now: this.scheduling.now?.(),
    });
    await this.checkProviderIsFree(booking, service.hours);
    await this.bookings.create(booking);

    const view = await this.bookingQueries.getById(booking.id);
    if (!view) throw new NotFoundError("Booking");
    this.notifications.bookingRequested(view);
    return withAllowedActions(view, "customer");
  }

  /** Inside the provider's hours, not on their time off, and not over a job they've accepted. */
  private async checkProviderIsFree(booking: Booking, serviceHours: DayHours[] | null): Promise<void> {
    const schedule = await loadSchedule(
      this.availability,
      booking.providerId,
      this.scheduling,
      {
        from: new Date(booking.scheduledAt.getTime() - DAY_MS),
        to: new Date(booking.endsAt.getTime() + DAY_MS),
      },
      zonedParts(booking.scheduledAt, this.scheduling.timeZone).date,
      serviceHours,
    );
    switch (slotProblem(schedule, booking.scheduledAt, booking.durationMinutes)) {
      case "away":
        throw new ValidationError("The provider is away that day. Choose another date.");
      case "outside-hours":
        throw new ValidationError("The provider doesn't take jobs at that time. Choose one of the times offered.");
      case "taken":
        throw new ConflictError("That time has just been taken. Choose another time.");
    }
  }
}
