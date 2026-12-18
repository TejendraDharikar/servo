import type { BookingDto } from "@servo/contracts";
import type { ProviderRepository } from "../../ports/provider-repository.port.js";
import type { BookingView } from "../../ports/booking-query.port.js";
import { Booking, type BookingActor } from "../../../domain/entities/booking.entity.js";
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

export function withAllowedActions(view: BookingView, actor: BookingActor): BookingDto {
  return {
    ...view,
    allowedActions: Booking.allowedActions(view.status, actor),
    canReview: view.review === null && Booking.canBeReviewed(view.status, actor),
    canEditReview: view.review !== null && actor === "customer",
    canReplyToReview: view.review !== null && actor === "provider",
  };
}
