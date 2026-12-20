import { randomUUID } from "node:crypto";
import type { BookingDto, CreateBookingRequest } from "@servo/contracts";
import { noNotifications, type Notifications } from "../../notifications/notifier.js";
import type { UseCase } from "../../common/use-case.interface.js";
import type { BookingRepository } from "../../ports/booking-repository.port.js";
import type { BookingQueryService } from "../../ports/booking-query.port.js";
import type { ServiceRepository } from "../../ports/service-repository.port.js";
import type { ProviderRepository } from "../../ports/provider-repository.port.js";
import { CANCEL_WINDOW_HOURS, DEFAULT_CANCELLATION_POLICY } from "../../../domain/bookings/cancellation-rules.js";
import type { AvailabilityRepository, SchedulingSettings } from "../../ports/availability.port.js";
import { Booking } from "../../../domain/entities/booking.entity.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";
import { ValidationError } from "../../../domain/errors/validation.error.js";
import { withAllowedActions } from "./booking-access.js";
import { assertProviderIsFree } from "./provider-time.js";

export type CreateBookingInput = Omit<CreateBookingRequest, "scheduledAt"> & {
  userId: string;
  scheduledAt: Date;
};

export interface CreateBookingUseCase extends UseCase<CreateBookingInput, BookingDto> {}

export class CreateBooking implements CreateBookingUseCase {
  constructor(
    private readonly services: ServiceRepository,
    private readonly providers: ProviderRepository,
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

    const provider = await this.providers.findById(service.providerId);
    const policy = provider?.cancellationPolicy ?? DEFAULT_CANCELLATION_POLICY;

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
      cancelWindowHours: CANCEL_WINDOW_HOURS[policy],
      now: this.scheduling.now?.(),
    });
    await assertProviderIsFree(this.availability, this.scheduling, booking, service.hours, "customer");
    await this.bookings.create(booking);

    const view = await this.bookingQueries.getById(booking.id);
    if (!view) throw new NotFoundError("Booking");
    this.notifications.bookingRequested(view);
    return withAllowedActions(view, "customer");
  }
}
