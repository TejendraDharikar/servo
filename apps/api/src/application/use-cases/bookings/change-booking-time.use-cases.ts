import { randomUUID } from "node:crypto";
import type { BookingDto, ServiceAvailabilityDto, TimeChangeAction } from "@servo/contracts";
import { noNotifications, type Notifications } from "../../notifications/notifier.js";
import type { UseCase } from "../../common/use-case.interface.js";
import type { AvailabilityRepository, SchedulingSettings } from "../../ports/availability.port.js";
import type { BookingRepository, BookingSnapshot, ReplacedTimeChange } from "../../ports/booking-repository.port.js";
import type { BookingQueryService } from "../../ports/booking-query.port.js";
import type { ProviderRepository } from "../../ports/provider-repository.port.js";
import type { ServiceRepository } from "../../ports/service-repository.port.js";
import { availabilityOn } from "../availability/availability.use-cases.js";
import { Booking, type BookingActor } from "../../../domain/entities/booking.entity.js";
import { BookingTimeChange, isTimeChangePossible } from "../../../domain/entities/booking-time-change.entity.js";
import { ConflictError } from "../../../domain/errors/conflict.error.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";
import { resolveBookingActor, withAllowedActions } from "./booking-access.js";
import { assertProviderIsFree } from "./provider-time.js";

const STALE = "This booking was just updated by someone else. Refresh and try again.";

const otherSide = (actor: BookingActor) => (actor === "customer" ? "provider" : "customer");

const snapshot = (booking: Booking): BookingSnapshot => ({ status: booking.status, scheduledAt: booking.scheduledAt });

/** Everything the three use cases below need. */
export interface BookingTimeDependencies {
  providers: ProviderRepository;
  services: ServiceRepository;
  bookings: BookingRepository;
  bookingQueries: BookingQueryService;
  availability: AvailabilityRepository;
  scheduling: SchedulingSettings;
  notifications?: Notifications;
}

abstract class BookingTimeUseCase {
  protected readonly notifications: Notifications;

  constructor(protected readonly deps: BookingTimeDependencies) {
    this.notifications = deps.notifications ?? noNotifications;
  }

  protected now(): Date {
    return this.deps.scheduling.now?.() ?? new Date();
  }

  /** The booking and which side of it the user is on; "not found" for anyone else. */
  protected async load(userId: string, bookingId: string): Promise<{ booking: Booking; actor: BookingActor }> {
    const booking = await this.deps.bookings.findById(bookingId);
    if (!booking) throw new NotFoundError("Booking");
    const actor = await resolveBookingActor(this.deps.providers, userId, booking);
    return { booking, actor };
  }

  /** The hours the job's service is offered in, if it has its own (it may have been removed since). */
  protected async serviceHours(booking: Booking) {
    const service = await this.deps.services.findById(booking.serviceId);
    return service?.hours ?? null;
  }

  protected async view(bookingId: string) {
    const view = await this.deps.bookingQueries.getById(bookingId);
    if (!view) throw new NotFoundError("Booking");
    return view;
  }
}

// ---------- The times a booking can move to ----------

export interface GetBookingAvailabilityInput {
  userId: string;
  bookingId: string;
  date: string;
}

export interface GetBookingAvailabilityUseCase extends UseCase<GetBookingAvailabilityInput, ServiceAvailabilityDto> {}

/** Like a service's times, for the booking's own length, with its own time not counted as taken. */
export class GetBookingAvailability extends BookingTimeUseCase implements GetBookingAvailabilityUseCase {
  async execute({ userId, bookingId, date }: GetBookingAvailabilityInput): Promise<ServiceAvailabilityDto> {
    const { booking } = await this.load(userId, bookingId);
    if (!Booking.canChangeTime(booking.status, booking.scheduledAt, this.now())) {
      throw new ConflictError("This booking's time can't be changed now.");
    }
    return availabilityOn(this.deps.availability, this.deps.scheduling, {
      providerId: booking.providerId,
      serviceHours: await this.serviceHours(booking),
      durationMinutes: booking.durationMinutes,
      date,
      exceptBooking: { id: booking.id, scheduledAt: booking.scheduledAt },
    });
  }
}

// ---------- Asking for a new time ----------

export interface ChangeBookingTimeInput {
  userId: string;
  bookingId: string;
  scheduledAt: Date;
}

export interface ChangeBookingTimeUseCase extends UseCase<ChangeBookingTimeInput, BookingDto> {}

/**
 * Asks the other side to move the booking, replacing the user's own earlier request. The
 * customer of a request the provider hasn't accepted yet moves it at once instead.
 */
export class ChangeBookingTime extends BookingTimeUseCase implements ChangeBookingTimeUseCase {
  async execute({ userId, bookingId, scheduledAt }: ChangeBookingTimeInput): Promise<BookingDto> {
    const { booking, actor } = await this.load(userId, bookingId);
    const now = this.now();
    booking.assertCanMoveTo(scheduledAt, now);

    let replaces: ReplacedTimeChange | null = null;
    const open = await this.deps.bookings.findOpenTimeChange(booking.id);
    if (open) {
      if (open.proposedBy !== actor && isTimeChangePossible(open, booking.scheduledAt, now)) {
        throw new ConflictError(`The ${otherSide(actor)} has asked for a new time. Accept or decline it first.`);
      }
      // Theirs can't be accepted any more; ours is replaced by this one.
      replaces = { id: open.id, status: open.proposedBy === actor ? "WITHDRAWN" : "EXPIRED" };
    }

    await assertProviderIsFree(
      this.deps.availability,
      this.deps.scheduling,
      { providerId: booking.providerId, scheduledAt, durationMinutes: booking.durationMinutes },
      await this.serviceHours(booking),
      actor,
      booking.id,
    );

    const expected = snapshot(booking);
    const from = booking.scheduledAt;
    const change = { id: randomUUID(), bookingId: booking.id, fromAt: from, toAt: scheduledAt, by: actor, now };

    if (Booking.timeChangeTakesEffect(booking.status, actor) === "now") {
      booking.moveTo(scheduledAt);
      const result = await this.deps.bookings.moveBooking(booking, expected, BookingTimeChange.moved(change), replaces);
      if (result !== "saved") throw new ConflictError(STALE);
      const view = await this.view(booking.id);
      this.notifications.bookingTimeChanged(view, { from: from.toISOString(), by: actor, how: "moved" });
      return withAllowedActions(view, actor, now);
    }

    const result = await this.deps.bookings.addTimeChange(BookingTimeChange.propose(change), expected, replaces);
    if (result !== "saved") throw new ConflictError(STALE);
    const view = await this.view(booking.id);
    this.notifications.bookingTimeProposed(view, { fromAt: from.toISOString(), toAt: scheduledAt.toISOString() }, actor);
    return withAllowedActions(view, actor, now);
  }
}

// ---------- Answering a request ----------

export interface DecideTimeChangeInput {
  userId: string;
  bookingId: string;
  action: TimeChangeAction;
}

export interface DecideTimeChangeUseCase extends UseCase<DecideTimeChangeInput, BookingDto> {}

/** The other side accepts or declines a request for a new time; the one who asked can withdraw it. */
export class DecideTimeChange extends BookingTimeUseCase implements DecideTimeChangeUseCase {
  async execute({ userId, bookingId, action }: DecideTimeChangeInput): Promise<BookingDto> {
    const { booking, actor } = await this.load(userId, bookingId);
    const now = this.now();
    const change = await this.deps.bookings.findOpenTimeChange(booking.id);
    if (!change) throw new ConflictError("There's no new time waiting for an answer. Refresh to see the booking.");
    change.decide(action, actor, booking.scheduledAt, now);

    if (action !== "accept") {
      if (!(await this.deps.bookings.closeTimeChange(change))) throw new ConflictError(STALE);
      const view = await this.view(booking.id);
      if (action === "decline") this.notifications.bookingTimeDeclined(view, change.toAt.toISOString(), change.proposedBy);
      return withAllowedActions(view, actor, now);
    }

    // Hours and time off may have changed since it was asked for.
    await assertProviderIsFree(
      this.deps.availability,
      this.deps.scheduling,
      { providerId: booking.providerId, scheduledAt: change.toAt, durationMinutes: booking.durationMinutes },
      await this.serviceHours(booking),
      actor,
      booking.id,
    );

    const expected = snapshot(booking);
    const from = booking.scheduledAt;
    // The customer agreeing to a time the provider offered for a request also confirms it.
    const confirms = change.proposedBy === "provider";
    booking.moveTo(change.toAt, { confirm: confirms });
    const confirmed = confirms && expected.status !== booking.status;

    const result = await this.deps.bookings.moveBooking(booking, expected, change, null);
    if (result === "stale") throw new ConflictError(STALE);
    if (result === "unavailable") {
      throw new ConflictError(
        actor === "provider"
          ? "You have another job at that time now. Decline this and ask for another time."
          : "The provider has another job at that time now. Decline this and ask for another time.",
      );
    }

    const view = await this.view(booking.id);
    this.notifications.bookingTimeChanged(view, { from: from.toISOString(), by: change.proposedBy, how: "accepted", confirmed });
    return withAllowedActions(view, actor, now);
  }
}
