import { describe, expect, it } from "vitest";
import { Review, REVIEW_COMMENT_MAX_LENGTH } from "../../src/domain/entities/review.entity.js";
import { BookingStatus } from "../../src/domain/enums/booking-status.enum.js";
import { ConflictError } from "../../src/domain/errors/conflict.error.js";
import { ForbiddenError } from "../../src/domain/errors/forbidden.error.js";
import { ValidationError } from "../../src/domain/errors/validation.error.js";
import { makeBooking } from "../support/fakes.js";

const completed = makeBooking({ status: BookingStatus.COMPLETED });
const write = (input: { rating?: number; comment?: string | null; actor?: "customer" | "provider" } = {}) =>
  Review.write({ id: "r1", booking: completed, actor: input.actor ?? "customer", rating: input.rating ?? 5, comment: input.comment });

describe("Review.write", () => {
  it("takes the customer and provider from the booking and trims the comment", () => {
    const review = write({ comment: "  Great job!  " });
    expect(review.customerId).toBe(completed.customerId);
    expect(review.providerId).toBe(completed.providerId);
    expect(review.bookingId).toBe(completed.id);
    expect(review.comment).toBe("Great job!");
  });

  it("stores a blank comment as null", () => {
    expect(write({ comment: "   " }).comment).toBeNull();
    expect(write({ comment: null }).comment).toBeNull();
  });

  it("only lets the customer review", () => {
    expect(() => write({ actor: "provider" })).toThrow(ForbiddenError);
  });

  it("only allows reviews of completed jobs", () => {
    const accepted = makeBooking({ status: BookingStatus.ACCEPTED });
    expect(() => Review.write({ id: "r1", booking: accepted, actor: "customer", rating: 5 })).toThrow(ConflictError);
  });

  it.each([0, 6, 4.5, Number.NaN])("rejects a rating of %s", (rating) => {
    expect(() => write({ rating })).toThrow(ValidationError);
  });

  it("rejects comments over the limit", () => {
    expect(() => write({ comment: "x".repeat(REVIEW_COMMENT_MAX_LENGTH + 1) })).toThrow(ValidationError);
    expect(write({ comment: "x".repeat(REVIEW_COMMENT_MAX_LENGTH) }).comment).toHaveLength(REVIEW_COMMENT_MAX_LENGTH);
  });
});
