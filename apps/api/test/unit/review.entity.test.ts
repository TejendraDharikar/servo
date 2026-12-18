import { describe, expect, it } from "vitest";
import { Review, REVIEW_COMMENT_MAX_LENGTH, REVIEW_REPLY_MAX_LENGTH } from "../../src/domain/entities/review.entity.js";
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

describe("Review.edit", () => {
  it("lets the customer change the rating and comment, and marks it edited", () => {
    const review = write({ rating: 2, comment: "Late" });
    expect(review.editedAt).toBeNull();
    expect(review.edit("customer", { rating: 4, comment: "  Late, but great work  " })).toBe(true);
    expect(review).toMatchObject({ rating: 4, comment: "Late, but great work" });
    expect(review.editedAt).toBeInstanceOf(Date);
  });

  it("doesn't mark an unchanged save as edited", () => {
    const review = write({ rating: 5, comment: "Great" });
    expect(review.edit("customer", { rating: 5, comment: " Great " })).toBe(false);
    expect(review.editedAt).toBeNull();
  });

  it("only lets the customer edit", () => {
    expect(() => write().edit("provider", { rating: 1 })).toThrow(ForbiddenError);
  });

  it("leaves the review as it was when the change is invalid", () => {
    const review = write({ rating: 5, comment: "Great" });
    expect(() => review.edit("customer", { rating: 9, comment: "Changed" })).toThrow(ValidationError);
    expect(review).toMatchObject({ rating: 5, comment: "Great", editedAt: null });
  });
});

describe("Review replies", () => {
  it("lets the provider reply, trimmed, and replace the reply", () => {
    const review = write();
    review.writeReply("provider", "  Thanks, Cam!  ");
    expect(review.reply).toBe("Thanks, Cam!");
    expect(review.repliedAt).toBeInstanceOf(Date);
    review.writeReply("provider", "Thanks again.");
    expect(review.reply).toBe("Thanks again.");
  });

  it("only lets the provider reply or remove the reply", () => {
    expect(() => write().writeReply("customer", "Me too")).toThrow(ForbiddenError);
    expect(() => write().removeReply("customer")).toThrow(ForbiddenError);
  });

  it("refuses an empty or overlong reply", () => {
    expect(() => write().writeReply("provider", "   ")).toThrow(ValidationError);
    expect(() => write().writeReply("provider", "x".repeat(REVIEW_REPLY_MAX_LENGTH + 1))).toThrow(ValidationError);
  });

  it("removes the reply", () => {
    const review = write();
    review.writeReply("provider", "Thanks!");
    review.removeReply("provider");
    expect(review).toMatchObject({ reply: null, repliedAt: null });
  });

  it("only lets the customer delete", () => {
    expect(() => write().assertCanDelete("provider")).toThrow(ForbiddenError);
    expect(() => write().assertCanDelete("customer")).not.toThrow();
  });
});
