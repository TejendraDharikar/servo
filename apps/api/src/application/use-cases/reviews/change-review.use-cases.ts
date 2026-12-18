import type { BookingDto } from "@servo/contracts";
import type { UseCase } from "../../common/use-case.interface.js";
import type { BookingRepository } from "../../ports/booking-repository.port.js";
import type { BookingQueryService } from "../../ports/booking-query.port.js";
import type { ProviderRepository } from "../../ports/provider-repository.port.js";
import type { ReviewRepository } from "../../ports/review-repository.port.js";
import type { BookingActor } from "../../../domain/entities/booking.entity.js";
import type { Review } from "../../../domain/entities/review.entity.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";
import { noNotifications, type Notifications } from "../../notifications/notifier.js";
import { resolveBookingActor, withAllowedActions } from "../bookings/booking-access.js";

/** Everything changing a review needs; the use cases below share it. */
export class ReviewChanges {
  constructor(
    readonly providers: ProviderRepository,
    readonly bookings: BookingRepository,
    readonly reviews: ReviewRepository,
    readonly bookingQueries: BookingQueryService,
    readonly notifications: Notifications = noNotifications,
  ) {}

  /** The booking's review and which side of it the user is on. Strangers get "not found". */
  async load(userId: string, bookingId: string): Promise<{ actor: BookingActor; review: Review }> {
    const booking = await this.bookings.findById(bookingId);
    if (!booking) throw new NotFoundError("Booking");
    const actor = await resolveBookingActor(this.providers, userId, booking);
    const review = await this.reviews.findByBookingId(booking.id);
    if (!review) throw new NotFoundError("Review");
    return { actor, review };
  }

  /** The booking as the user now sees it. */
  async view(bookingId: string, actor: BookingActor): Promise<BookingDto> {
    const view = await this.bookingQueries.getById(bookingId);
    if (!view) throw new NotFoundError("Booking");
    return withAllowedActions(view, actor);
  }
}

export interface EditReviewInput {
  userId: string;
  bookingId: string;
  rating: number;
  comment?: string | null;
}

/** The customer changes their rating or comment. */
export class EditReview implements UseCase<EditReviewInput, BookingDto> {
  constructor(private readonly deps: ReviewChanges) {}

  async execute({ userId, bookingId, rating, comment }: EditReviewInput): Promise<BookingDto> {
    const { actor, review } = await this.deps.load(userId, bookingId);
    if (review.edit(actor, { rating, comment }) && !(await this.deps.reviews.saveContent(review))) {
      throw new NotFoundError("Review");
    }
    return this.deps.view(bookingId, actor);
  }
}

export interface ReviewOnBookingInput {
  userId: string;
  bookingId: string;
}

/** The customer deletes their review; they may write a new one afterwards. */
export class DeleteReview implements UseCase<ReviewOnBookingInput, BookingDto> {
  constructor(private readonly deps: ReviewChanges) {}

  async execute({ userId, bookingId }: ReviewOnBookingInput): Promise<BookingDto> {
    const { actor, review } = await this.deps.load(userId, bookingId);
    review.assertCanDelete(actor);
    // Already gone (e.g. deleted in another tab) is what they wanted anyway.
    await this.deps.reviews.delete(review);
    return this.deps.view(bookingId, actor);
  }
}

export interface ReplyToReviewInput extends ReviewOnBookingInput {
  reply: string;
}

/** The provider writes or replaces their public reply. The customer hears about the first one. */
export class ReplyToReview implements UseCase<ReplyToReviewInput, BookingDto> {
  constructor(private readonly deps: ReviewChanges) {}

  async execute({ userId, bookingId, reply }: ReplyToReviewInput): Promise<BookingDto> {
    const { actor, review } = await this.deps.load(userId, bookingId);
    const firstReply = review.reply === null;
    review.writeReply(actor, reply);
    if (!(await this.deps.reviews.saveReply(review))) throw new NotFoundError("Review");

    const booking = await this.deps.view(bookingId, actor);
    if (firstReply) this.deps.notifications.reviewReplied(booking, review.reply ?? "");
    return booking;
  }
}

/** The provider takes their reply down. */
export class RemoveReviewReply implements UseCase<ReviewOnBookingInput, BookingDto> {
  constructor(private readonly deps: ReviewChanges) {}

  async execute({ userId, bookingId }: ReviewOnBookingInput): Promise<BookingDto> {
    const { actor, review } = await this.deps.load(userId, bookingId);
    review.removeReply(actor);
    if (!(await this.deps.reviews.saveReply(review))) throw new NotFoundError("Review");
    return this.deps.view(bookingId, actor);
  }
}
