import { beforeEach, describe, expect, it } from "vitest";
import { PerformBookingAction } from "../../src/application/use-cases/bookings/perform-booking-action.use-case.js";
import { CreateReview } from "../../src/application/use-cases/reviews/create-review.use-case.js";
import { BookingStatus } from "../../src/domain/enums/booking-status.enum.js";
import { ConflictError } from "../../src/domain/errors/conflict.error.js";
import { ForbiddenError } from "../../src/domain/errors/forbidden.error.js";
import { NotFoundError } from "../../src/domain/errors/not-found.error.js";
import {
  FakeBookingQueries,
  FakeBookingRepository,
  FakeProviderRepository,
  FakeReviewRepository,
  makeBooking,
} from "../support/fakes.js";

const CUSTOMER = "customer-user";
const PROVIDER_USER = "provider-user";
const STRANGER = "someone-else";

let providers: FakeProviderRepository;
let bookings: FakeBookingRepository;
let reviews: FakeReviewRepository;
let queries: FakeBookingQueries;

beforeEach(() => {
  providers = new FakeProviderRepository().add("provider-1", PROVIDER_USER);
  bookings = new FakeBookingRepository();
  reviews = new FakeReviewRepository();
  queries = new FakeBookingQueries(bookings, reviews);
});

describe("PerformBookingAction", () => {
  const perform = (userId: string, action: "accept" | "cancel") =>
    new PerformBookingAction(providers, bookings, queries).execute({ userId, bookingId: "booking-1", action });

  it("lets the provider accept and returns what they can do next", async () => {
    await bookings.create(makeBooking());
    const result = await perform(PROVIDER_USER, "accept");
    expect(result.status).toBe(BookingStatus.ACCEPTED);
    expect(result.allowedActions).toEqual(["start", "cancel"]);
  });

  it("hides other people's bookings", async () => {
    await bookings.create(makeBooking());
    await expect(perform(STRANGER, "cancel")).rejects.toThrow(NotFoundError);
  });

  it("reports a conflict when someone else changed the booking first", async () => {
    await bookings.create(makeBooking());
    bookings.failNextSave = true;
    await expect(perform(CUSTOMER, "cancel")).rejects.toThrow(ConflictError);
  });
});

describe("CreateReview", () => {
  const review = (userId: string, rating = 5) =>
    new CreateReview(providers, bookings, reviews, queries).execute({ userId, bookingId: "booking-1", rating, comment: "Great" });

  it("saves the customer's review and stops offering another", async () => {
    await bookings.create(makeBooking({ status: BookingStatus.COMPLETED }));
    const result = await review(CUSTOMER, 4);
    expect(result.review).toMatchObject({ rating: 4, comment: "Great" });
    expect(result.canReview).toBe(false);
    expect(reviews.reviews).toHaveLength(1);
  });

  it("refuses a second review of the same booking", async () => {
    await bookings.create(makeBooking({ status: BookingStatus.COMPLETED }));
    await review(CUSTOMER);
    await expect(review(CUSTOMER)).rejects.toThrow(ConflictError);
  });

  it("refuses the provider, and hides the booking from strangers", async () => {
    await bookings.create(makeBooking({ status: BookingStatus.COMPLETED }));
    await expect(review(PROVIDER_USER)).rejects.toThrow(ForbiddenError);
    await expect(review(STRANGER)).rejects.toThrow(NotFoundError);
  });

  it("refuses a review before the job is done", async () => {
    await bookings.create(makeBooking({ status: BookingStatus.ACCEPTED }));
    await expect(review(CUSTOMER)).rejects.toThrow(ConflictError);
  });

  it("404s for an unknown booking", async () => {
    await expect(review(CUSTOMER)).rejects.toThrow(NotFoundError);
  });
});
