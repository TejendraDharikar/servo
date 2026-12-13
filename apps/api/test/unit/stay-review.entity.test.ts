import { describe, expect, it } from "vitest";
import { RentalRequest } from "../../src/domain/entities/rental-request.entity.js";
import { StayReview } from "../../src/domain/entities/stay-review.entity.js";
import { RentalStatus, StayType } from "../../src/domain/enums/rental.enum.js";
import { ConflictError } from "../../src/domain/errors/conflict.error.js";
import { ValidationError } from "../../src/domain/errors/validation.error.js";

const endedAt = new Date("2026-06-23T10:00:00Z");

const rental = (overrides: Partial<ReturnType<RentalRequest["toJSON"]>> = {}) =>
  new RentalRequest({
    id: "r1",
    listingId: "l1",
    renterId: "renter",
    hostId: "h1",
    startDate: new Date("2026-06-20T00:00:00Z"),
    endDate: new Date("2026-06-23T00:00:00Z"),
    stayType: StayType.NIGHTLY,
    price: 45,
    total: 135,
    deposit: null,
    houseRules: null,
    message: null,
    status: RentalStatus.ENDED,
    endedAt,
    createdAt: endedAt,
    updatedAt: endedAt,
    ...overrides,
  });

const write = (r: RentalRequest, now: Date, actor: "renter" | "host" = "renter", rating = 4) =>
  StayReview.write({ id: "s1", rental: r, actor, rating, comment: "  Lovely room  ", now });

describe("StayReview.write", () => {
  it("is hidden until the review window closes (published early when both review)", () => {
    const review = write(rental(), new Date("2026-06-24T09:00:00Z"));
    expect(review.toJSON()).toMatchObject({
      author: "RENTER",
      comment: "Lovely room",
      listingId: "l1",
      hostId: "h1",
      renterId: "renter",
      publishedAt: new Date("2026-07-07T10:00:00Z"),
    });
    expect(write(rental(), new Date("2026-06-24T09:00:00Z"), "host").author).toBe("HOST");
  });

  it("only works after the stay ended, within 14 days", () => {
    const active = rental({ status: RentalStatus.ACTIVE, endedAt: null });
    expect(() => write(active, endedAt)).toThrow("once the host has ended it");
    expect(() => write(rental(), new Date("2026-07-07T10:00:01Z"))).toThrow(ConflictError);
    expect(() => write(rental(), new Date("2026-07-07T10:00:00Z"))).not.toThrow();
  });

  it("checks the rating", () => {
    expect(() => write(rental(), endedAt, "renter", 0)).toThrow(ValidationError);
    expect(() => write(rental(), endedAt, "renter", 4.5)).toThrow(ValidationError);
  });
});

describe("ending a stay", () => {
  it("records when it ended, which opens reviews", () => {
    const r = rental({ status: RentalStatus.ACTIVE, endedAt: null });
    expect(RentalRequest.canBeReviewed(r.status, r.endedAt)).toBe(false);
    r.perform("end", "host", endedAt);
    expect(r.endedAt).toEqual(endedAt);
    expect(RentalRequest.canBeReviewed(r.status, r.endedAt, new Date("2026-06-30T00:00:00Z"))).toBe(true);
  });
});
