import type { Review } from "../../domain/entities/review.entity.js";

export interface ReviewRepository {
  /**
   * Saves the review and refreshes the provider's and service's rating and review count
   * in the same transaction. Returns false if the booking already has a review.
   */
  create(review: Review): Promise<boolean>;
}
