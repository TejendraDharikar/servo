import { ConflictError } from "../errors/conflict.error.js";
import { ValidationError } from "../errors/validation.error.js";
import { RentalRequest, reviewDeadline, type RentalActor } from "./rental-request.entity.js";
import { REVIEW_COMMENT_MAX_LENGTH } from "./review.entity.js";

export type ReviewAuthor = "RENTER" | "HOST";

export const REVIEW_AUTHOR: Record<RentalActor, ReviewAuthor> = { renter: "RENTER", host: "HOST" };

export interface StayReviewProps {
  id: string;
  rentalId: string;
  listingId: string;
  hostId: string;
  renterId: string;
  author: ReviewAuthor;
  rating: number;
  comment: string | null;
  /**
   * When the other side and the public can see it. Starts at the end of the review window;
   * brought forward to "now" once both sides have reviewed (done when saving).
   */
  publishedAt: Date;
  createdAt: Date;
}

export interface WriteStayReviewInput {
  id: string;
  rental: RentalRequest;
  actor: RentalActor;
  rating: number;
  comment?: string | null;
  now?: Date;
}

/**
 * A review of a stay: the renter reviews the room and host, the host reviews the renter.
 * Reviews are blind: neither side sees the other's until both have written theirs or the
 * window closes, so nobody can answer a bad review with a revenge one.
 */
export class StayReview {
  private constructor(private readonly props: StayReviewProps) {
    this.validate();
  }

  static write({ id, rental, actor, rating, comment, now = new Date() }: WriteStayReviewInput): StayReview {
    if (!RentalRequest.canBeReviewed(rental.status, rental.endedAt, now)) {
      throw new ConflictError(
        rental.endedAt
          ? "The time to review this stay is over."
          : "You can review a stay once the host has ended it.",
      );
    }
    const { listingId, hostId, renterId } = rental.toJSON();
    return new StayReview({
      id,
      rentalId: rental.id,
      listingId,
      hostId,
      renterId,
      author: REVIEW_AUTHOR[actor],
      rating,
      comment: comment?.trim() || null,
      publishedAt: reviewDeadline(rental.endedAt!),
      createdAt: now,
    });
  }

  get id(): string {
    return this.props.id;
  }
  get rentalId(): string {
    return this.props.rentalId;
  }
  get author(): ReviewAuthor {
    return this.props.author;
  }

  private validate(): void {
    if (!Number.isInteger(this.props.rating) || this.props.rating < 1 || this.props.rating > 5) {
      throw new ValidationError("Choose a rating from 1 to 5 stars.");
    }
    if (this.props.comment && this.props.comment.length > REVIEW_COMMENT_MAX_LENGTH) {
      throw new ValidationError(`Keep the review under ${REVIEW_COMMENT_MAX_LENGTH} characters.`);
    }
  }

  toJSON(): StayReviewProps {
    return { ...this.props };
  }
}
