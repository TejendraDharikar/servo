import type { Review } from "../../domain/entities/review.entity.js";

export interface ReviewRepository {
  /**
   * Saves the review and refreshes the provider's and service's rating and review count
   * in the same transaction. Returns false if the booking already has a review.
   */
  create(review: Review): Promise<boolean>;

  findByBookingId(bookingId: string): Promise<Review | null>;

  /**
   * Saves the customer's rating, comment and edit time (nothing else, so a reply saved at
   * the same moment isn't lost) and refreshes the ratings. Returns false if the review is gone.
   */
  saveContent(review: Review): Promise<boolean>;

  /** Saves only the provider's reply. Returns false if the review is gone. */
  saveReply(review: Review): Promise<boolean>;

  /** Deletes the review (and its reply) and refreshes the ratings. Returns false if it was already gone. */
  delete(review: Review): Promise<boolean>;
}
