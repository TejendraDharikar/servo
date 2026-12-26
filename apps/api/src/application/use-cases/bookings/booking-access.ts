import type { BookingDto } from "@servo/contracts";
import type { ProviderRepository } from "../../ports/provider-repository.port.js";
import type { BookingView } from "../../ports/booking-query.port.js";
import { Booking, type BookingActor } from "../../../domain/entities/booking.entity.js";
import { BookingTimeChange, isTimeChangePossible } from "../../../domain/entities/booking-time-change.entity.js";
import { isLateCancellation } from "../../../domain/bookings/cancellation-rules.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";

/**
 * Works out which side of a booking the user is on. Users who are neither get
 * "not found" rather than "forbidden", so booking ids can't be probed.
 */
export async function resolveBookingActor(
  providers: ProviderRepository,
  userId: string,
  booking: { customerId: string; providerId: string },
): Promise<BookingActor> {
  if (booking.customerId === userId) return "customer";
  const provider = await providers.findByUserId(userId);
  if (provider && provider.id === booking.providerId) return "provider";
  throw new NotFoundError("Booking");
}

/** Adds what `actor` may do next. `now` decides what the job's time still allows. */
export function withAllowedActions(view: BookingView, actor: BookingActor, now: Date = new Date()): BookingDto {
  const scheduledAt = new Date(view.scheduledAt);
  const open = view.timeChange
    ? { ...view.timeChange, status: "PROPOSED" as const, fromAt: new Date(view.timeChange.fromAt), toAt: new Date(view.timeChange.toAt) }
    : null;
  const theirsIsOpen = open !== null && open.proposedBy !== actor && isTimeChangePossible(open, scheduledAt, now);
  return {
    ...view,
    allowedActions: Booking.allowedActions(view.status, actor, scheduledAt, now),
    canReview: view.review === null && Booking.canBeReviewed(view.status, actor),
    canEditReview: view.review !== null && actor === "customer",
    canReplyToReview: view.review !== null && actor === "provider",
    timeChange:
      view.timeChange && open ? { ...view.timeChange, stillPossible: isTimeChangePossible(open, scheduledAt, now) } : null,
    // While the other side's request can still be accepted, it's answered first.
    canChangeTime: Booking.canChangeTime(view.status, scheduledAt, now) && !theirsIsOpen,
    timeChangeActions: open ? BookingTimeChange.actionsFor(open, actor, scheduledAt, now) : [],
    cancelIsLate: isLateCancellation(
      { status: view.status, scheduledAt, cancelWindowHours: view.cancelPolicy?.windowHours ?? null },
      now,
    ),
    customerLateCancellations: actor === "provider" ? view.customerLateCancellations : null,
    canDisputeNoShow: Booking.canDisputeNoShow(
      view.status,
      view.noShow
        ? {
            ...view.noShow,
            reportedAt: new Date(view.noShow.reportedAt),
            disputedAt: view.noShow.disputedAt ? new Date(view.noShow.disputedAt) : null,
          }
        : null,
      actor,
      now,
    ),
    customerNoShows: actor === "provider" ? view.customerNoShows : null,
  };
}
