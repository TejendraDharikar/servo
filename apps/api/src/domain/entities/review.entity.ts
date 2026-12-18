import { ConflictError } from "../errors/conflict.error.js";
import { ForbiddenError } from "../errors/forbidden.error.js";
import { ValidationError } from "../errors/validation.error.js";
import { Booking, type BookingActor } from "./booking.entity.js";

export const REVIEW_COMMENT_MAX_LENGTH = 1000;
export const REVIEW_REPLY_MAX_LENGTH = 1000;

export interface ReviewProps {
  id: string;
  customerId: string;
  providerId: string;
  bookingId: string;
  rating: number;
  comment?: string | null;
  /** Set when the customer changes the rating or comment. */
  editedAt?: Date | null;
  /** The provider's public answer. */
  reply?: string | null;
  repliedAt?: Date | null;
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
    const now = new Date();
    return new Review({
      id,
      customerId: booking.customerId,
      providerId: booking.providerId,
      bookingId: booking.id,
      rating,
      comment: blankToNull(comment),
      editedAt: null,
      reply: null,
      repliedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  /**
   * The customer changes their rating or comment. Returns false, changing nothing,
   * when both are the same as before, so an unchanged save isn't marked as edited.
   */
  edit(actor: BookingActor, { rating, comment }: { rating: number; comment?: string | null }): boolean {
    if (actor !== "customer") throw new ForbiddenError("Only the customer who wrote the review can change it.");
    const next = blankToNull(comment);
    if (rating === this.props.rating && next === (this.props.comment ?? null)) return false;
    const now = new Date();
    this.apply({ rating, comment: next, editedAt: now, updatedAt: now });
    return true;
  }

  /** Only the customer who wrote a review can delete it. */
  assertCanDelete(actor: BookingActor): void {
    if (actor !== "customer") throw new ForbiddenError("Only the customer who wrote the review can delete it.");
  }

  /** The provider writes or replaces their public reply. */
  writeReply(actor: BookingActor, reply: string): void {
    if (actor !== "provider") throw new ForbiddenError("Only the provider who was reviewed can reply.");
    const text = blankToNull(reply);
    if (!text) throw new ValidationError("Write a reply, or remove it instead.");
    const now = new Date();
    this.apply({ reply: text, repliedAt: now, updatedAt: now });
  }

  /** The provider takes their reply down. */
  removeReply(actor: BookingActor): void {
    if (actor !== "provider") throw new ForbiddenError("Only the provider who was reviewed can remove the reply.");
    this.apply({ reply: null, repliedAt: null, updatedAt: new Date() });
  }

  /** Validates the changed review before keeping it, so a failed change leaves it as it was. */
  private apply(changes: Partial<ReviewProps>): void {
    const next = { ...this.props, ...changes };
    Review.validate(next);
    Object.assign(this.props, changes);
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

  get editedAt(): Date | null {
    return this.props.editedAt ?? null;
  }

  get reply(): string | null {
    return this.props.reply ?? null;
  }

  get repliedAt(): Date | null {
    return this.props.repliedAt ?? null;
  }

  private validate(): void {
    Review.validate(this.props);
  }

  private static validate(props: ReviewProps): void {
    if (!Number.isInteger(props.rating) || props.rating < 1 || props.rating > 5) {
      throw new ValidationError("Review rating must be an integer between 1 and 5.");
    }
    if (props.comment && props.comment.length > REVIEW_COMMENT_MAX_LENGTH) {
      throw new ValidationError(`Keep the review under ${REVIEW_COMMENT_MAX_LENGTH} characters.`);
    }
    if (props.reply && props.reply.length > REVIEW_REPLY_MAX_LENGTH) {
      throw new ValidationError(`Keep the reply under ${REVIEW_REPLY_MAX_LENGTH} characters.`);
    }
  }

  toJSON(): ReviewProps {
    return { ...this.props };
  }
}

function blankToNull(text: string | null | undefined): string | null {
  const trimmed = text?.trim();
  return trimmed ? trimmed : null;
}
