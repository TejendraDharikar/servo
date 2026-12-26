import type { BookingDto } from "@servo/contracts";
import { noNotifications, type Notifications } from "../../notifications/notifier.js";
import type { UseCase } from "../../common/use-case.interface.js";
import type { BookingRepository } from "../../ports/booking-repository.port.js";
import type { BookingQueryService } from "../../ports/booking-query.port.js";
import type { ProviderRepository } from "../../ports/provider-repository.port.js";
import { ConflictError } from "../../../domain/errors/conflict.error.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";
import { resolveBookingActor, withAllowedActions } from "./booking-access.js";

export interface DisputeNoShowInput {
  userId: string;
  bookingId: string;
  /** Why the report is wrong; the side that reported it sees this. */
  note: string;
}

export interface DisputeNoShowUseCase extends UseCase<DisputeNoShowInput, BookingDto> {}

/** The other side of a no-show report disputes it, once. The rules live in the Booking entity. */
export class DisputeNoShow implements DisputeNoShowUseCase {
  constructor(
    private readonly providers: ProviderRepository,
    private readonly bookings: BookingRepository,
    private readonly bookingQueries: BookingQueryService,
    private readonly notifications: Notifications = noNotifications,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute({ userId, bookingId, note }: DisputeNoShowInput): Promise<BookingDto> {
    const booking = await this.bookings.findById(bookingId);
    if (!booking) throw new NotFoundError("Booking");

    const actor = await resolveBookingActor(this.providers, userId, booking);
    booking.disputeNoShow(actor, note, this.now());
    if (!(await this.bookings.saveNoShowDispute(booking))) {
      throw new ConflictError("This report was already disputed. Refresh to see it.");
    }

    const view = await this.bookingQueries.getById(booking.id);
    if (!view) throw new NotFoundError("Booking");
    this.notifications.noShowDisputed(view, actor);
    return withAllowedActions(view, actor, this.now());
  }
}
