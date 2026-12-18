import { randomUUID } from "node:crypto";
import type { BookingDto } from "@servo/contracts";
import type { UseCase } from "../../common/use-case.interface.js";
import type { BookingRepository } from "../../ports/booking-repository.port.js";
import type { BookingQueryService } from "../../ports/booking-query.port.js";
import type { ProviderRepository } from "../../ports/provider-repository.port.js";
import type { ReviewRepository } from "../../ports/review-repository.port.js";
import { Review } from "../../../domain/entities/review.entity.js";
import { ConflictError } from "../../../domain/errors/conflict.error.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";
import { resolveBookingActor, withAllowedActions } from "../bookings/booking-access.js";
import { noNotifications, type Notifications } from "../../notifications/notifier.js";

export interface CreateReviewInput {
  userId: string;
  bookingId: string;
  rating: number;
  comment?: string | null;
}

/** Returns the booking with its new review, as the reviewer now sees it. */
export interface CreateReviewUseCase extends UseCase<CreateReviewInput, BookingDto> {}

export class CreateReview implements CreateReviewUseCase {
  constructor(
    private readonly providers: ProviderRepository,
    private readonly bookings: BookingRepository,
    private readonly reviews: ReviewRepository,
    private readonly bookingQueries: BookingQueryService,
    private readonly notifications: Notifications = noNotifications,
  ) {}

  async execute({ userId, bookingId, rating, comment }: CreateReviewInput): Promise<BookingDto> {
    const booking = await this.bookings.findById(bookingId);
    if (!booking) throw new NotFoundError("Booking");

    const actor = await resolveBookingActor(this.providers, userId, booking);
    const review = Review.write({ id: randomUUID(), booking, actor, rating, comment });

    if (!(await this.reviews.create(review))) {
      throw new ConflictError("You've already reviewed this booking.");
    }

    const view = await this.bookingQueries.getById(booking.id);
    if (!view) throw new NotFoundError("Booking");
    this.notifications.reviewPosted(view, { rating: review.rating, comment: review.comment ?? null });
    return withAllowedActions(view, actor);
  }
}
