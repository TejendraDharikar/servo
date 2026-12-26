import { randomUUID } from "node:crypto";
import type { BookingDto } from "@servo/contracts";
import { noNotifications, type Notifications } from "../../notifications/notifier.js";
import type { UseCase } from "../../common/use-case.interface.js";
import type { AvailabilityRepository, SchedulingSettings } from "../../ports/availability.port.js";
import type { BookingRepository } from "../../ports/booking-repository.port.js";
import type { BookingQueryService } from "../../ports/booking-query.port.js";
import type { BookingSeries, BookingSeriesRepository } from "../../ports/booking-series-repository.port.js";
import type { ProviderRepository } from "../../ports/provider-repository.port.js";
import type { ServiceRepository } from "../../ports/service-repository.port.js";
import { Booking, type BookingAction } from "../../../domain/entities/booking.entity.js";
import { CANCEL_WINDOW_HOURS, DEFAULT_CANCELLATION_POLICY } from "../../../domain/bookings/cancellation-rules.js";
import { nextRepeatAt } from "../../../domain/bookings/repeat-rules.js";
import { ConflictError } from "../../../domain/errors/conflict.error.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";
import { ValidationError } from "../../../domain/errors/validation.error.js";
import { resolveBookingActor, withAllowedActions } from "./booking-access.js";
import { assertProviderIsFree } from "./provider-time.js";

export interface RepeatBookingsDependencies {
  series: BookingSeriesRepository;
  services: ServiceRepository;
  providers: ProviderRepository;
  bookings: BookingRepository;
  bookingQueries: BookingQueryService;
  availability: AvailabilityRepository;
  scheduling: SchedulingSettings;
  notifications?: Notifications;
  /** Something went wrong booking the next one; the action that led to it still stands. */
  onError?: (error: unknown) => void;
}

/**
 * Keeps repeating jobs going. When one of a repeat's jobs is completed or cancelled, the next
 * request is made, at the repeat's next time; if that time isn't free, or the service is gone, the
 * repeat stops and the customer is told. A declined request or a no-show stops it too.
 */
export class RepeatBookings {
  private readonly notifications: Notifications;

  constructor(private readonly deps: RepeatBookingsDependencies) {
    this.notifications = deps.notifications ?? noNotifications;
  }

  private now(): Date {
    return this.deps.scheduling.now?.() ?? new Date();
  }

  /** After `action` changed `booking`. Never throws: problems go to onError. */
  async afterChange(booking: Booking, action: BookingAction): Promise<void> {
    if (!booking.seriesId) return;
    try {
      const series = await this.deps.series.findById(booking.seriesId);
      if (!series || series.endedAt) return;
      switch (action) {
        case "reject":
          await this.deps.series.end(series.id, "declined", this.now());
          return;
        case "no-show":
          await this.deps.series.end(series.id, "no-show", this.now());
          return;
        case "complete":
        case "cancel":
          await this.bookNext(series, booking);
          return;
      }
    } catch (error) {
      this.deps.onError?.(error);
    }
  }

  private async bookNext(series: BookingSeries, current: Booking): Promise<void> {
    const { services, providers, bookings, bookingQueries, availability, scheduling } = this.deps;
    const now = this.now();
    const service = await services.findById(series.serviceId);
    if (!service || !service.isActive || service.providerId !== series.providerId) {
      if (await this.deps.series.end(series.id, "service-gone", now)) {
        const view = await bookingQueries.getById(current.id);
        if (view) this.notifications.repeatEnded(view, { reason: "service-gone" });
      }
      return;
    }

    const provider = await providers.findById(series.providerId);
    const next = Booking.request({
      id: randomUUID(),
      customerId: series.customerId,
      providerId: series.providerId,
      serviceId: series.serviceId,
      scheduledAt: nextRepeatAt(series, current.scheduledAt, now, scheduling.timeZone),
      address: series.address,
      details: series.details,
      price: service.price,
      durationMinutes: service.durationMinutes,
      cancelWindowHours: CANCEL_WINDOW_HOURS[provider?.cancellationPolicy ?? DEFAULT_CANCELLATION_POLICY],
      seriesId: series.id,
      now,
    });
    try {
      await assertProviderIsFree(availability, scheduling, next, service.hours, "customer");
    } catch (error) {
      if (!(error instanceof ConflictError || error instanceof ValidationError)) throw error;
      if (await this.deps.series.end(series.id, "unavailable", now)) {
        const view = await bookingQueries.getById(current.id);
        if (view) this.notifications.repeatEnded(view, { reason: "unavailable", triedAt: next.scheduledAt.toISOString() });
      }
      return;
    }

    await bookings.create(next);
    const view = await bookingQueries.getById(next.id);
    if (!view) return;
    this.notifications.bookingRequested(view);
    this.notifications.repeatBooked(view);
  }
}

export interface StopRepeatingInput {
  userId: string;
  bookingId: string;
}

export interface StopRepeatingUseCase extends UseCase<StopRepeatingInput, BookingDto> {}

/** Either side stops a repeat: no more requests are made. Jobs already booked stay. */
export class StopRepeating implements StopRepeatingUseCase {
  constructor(
    private readonly deps: Pick<RepeatBookingsDependencies, "series" | "providers" | "bookings" | "bookingQueries" | "notifications">,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute({ userId, bookingId }: StopRepeatingInput): Promise<BookingDto> {
    const booking = await this.deps.bookings.findById(bookingId);
    if (!booking) throw new NotFoundError("Booking");
    const actor = await resolveBookingActor(this.deps.providers, userId, booking);
    if (!booking.seriesId) throw new ValidationError("This job doesn't repeat.");
    if (!(await this.deps.series.end(booking.seriesId, actor, this.now()))) {
      throw new ConflictError("This job has already stopped repeating.");
    }

    const view = await this.deps.bookingQueries.getById(booking.id);
    if (!view) throw new NotFoundError("Booking");
    (this.deps.notifications ?? noNotifications).repeatStopped(view, actor);
    return withAllowedActions(view, actor, this.now());
  }
}
