import type { BookingAction, BookingDto } from "@servo/contracts";
import { noNotifications, type Notifications } from "../../notifications/notifier.js";
import type { UseCase } from "../../common/use-case.interface.js";
import type { BookingRepository } from "../../ports/booking-repository.port.js";
import type { BookingQueryService } from "../../ports/booking-query.port.js";
import type { ProviderRepository } from "../../ports/provider-repository.port.js";
import { ConflictError } from "../../../domain/errors/conflict.error.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";
import { resolveBookingActor, withAllowedActions } from "./booking-access.js";
import type { RepeatBookings } from "./repeat-bookings.use-cases.js";

export interface PerformBookingActionInput {
  userId: string;
  bookingId: string;
  action: BookingAction;
  /** Why it's being cancelled (required when cancelling an accepted job late), or a no-show note. */
  reason?: string | null;
}

export interface PerformBookingActionUseCase extends UseCase<PerformBookingActionInput, BookingDto> {}

/** accept / reject / start / complete / cancel / no-show — rules live in the Booking entity. */
export class PerformBookingAction implements PerformBookingActionUseCase {
  constructor(
    private readonly providers: ProviderRepository,
    private readonly bookings: BookingRepository,
    private readonly bookingQueries: BookingQueryService,
    private readonly notifications: Notifications = noNotifications,
    private readonly now: () => Date = () => new Date(),
    /** Books the next job of a repeat, or stops it. */
    private readonly repeats?: RepeatBookings,
  ) {}

  async execute({ userId, bookingId, action, reason }: PerformBookingActionInput): Promise<BookingDto> {
    const booking = await this.bookings.findById(bookingId);
    if (!booking) throw new NotFoundError("Booking");

    const actor = await resolveBookingActor(this.providers, userId, booking);
    const previousStatus = booking.status;
    const now = this.now();
    booking.perform(action, actor, { now, reason });

    const result = await this.bookings.saveStatusChange(booking, previousStatus);
    if (result === "stale") {
      throw new ConflictError("This booking was just updated by someone else. Refresh and try again.");
    }
    if (result === "unavailable") {
      throw new ConflictError(
        "You already have a job at that time. Decline this request, or cancel the other job first.",
      );
    }

    await this.repeats?.afterChange(booking, action);
    const view = await this.bookingQueries.getById(booking.id);
    if (!view) throw new NotFoundError("Booking");
    this.notifications.bookingChanged(view, action, actor);
    return withAllowedActions(view, actor, now);
  }
}
