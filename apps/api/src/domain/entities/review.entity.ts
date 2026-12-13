import { ConflictError } from "../errors/conflict.error.js";
import { ForbiddenError } from "../errors/forbidden.error.js";
import { ValidationError } from "../errors/validation.error.js";
import { Booking, type BookingActor } from "./booking.entity.js";

export const REVIEW_COMMENT_MAX_LENGTH = 1000;

export interface ReviewProps {
  id: string;
  customerId: string;
  providerId: string;
  bookingId: string;
  rating: number;
  comment?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface WriteReviewInput {
  id: string;
  booking: Booking;
  actor: BookingActor;
  rating: number;
  comment?: string | null;
}

export class Review {
  constructor(private readonly props: ReviewProps) {
    this.validate();
  }

  /** A customer reviewing their own completed booking. */
  static write({ id, booking, actor, rating, comment }: WriteReviewInput): Review {
    if (actor !== "customer") {
      throw new ForbiddenError("Only the customer who booked the job can review it.");
    }
    if (!Booking.canBeReviewed(booking.status, actor)) {
      throw new ConflictError("You can review a booking once the job is completed.");
    }
    const trimmed = comment?.trim();
    const now = new Date();
    return new Review({
      id,
      customerId: booking.customerId,
      providerId: booking.providerId,
      bookingId: booking.id,
      rating,
      comment: trimmed ? trimmed : null,
      createdAt: now,
      updatedAt: now,
    });
  }

  get id(): string {
    return this.props.id;
  }

  get customerId(): string {
    return this.props.customerId;
  }

  get providerId(): string {
    return this.props.providerId;
  }

  get bookingId(): string {
    return this.props.bookingId;
  }

  get rating(): number {
    return this.props.rating;
  }

  get comment(): string | null | undefined {
    return this.props.comment;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  private validate(): void {
    if (!Number.isInteger(this.props.rating) || this.props.rating < 1 || this.props.rating > 5) {
      throw new ValidationError("Review rating must be an integer between 1 and 5.");
    }
    if (this.props.comment && this.props.comment.length > REVIEW_COMMENT_MAX_LENGTH) {
      throw new ValidationError(`Keep the review under ${REVIEW_COMMENT_MAX_LENGTH} characters.`);
    }
  }

  toJSON(): ReviewProps {
    return { ...this.props };
  }
}
