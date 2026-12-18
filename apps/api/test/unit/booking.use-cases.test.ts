import { beforeEach, describe, expect, it, vi } from "vitest";
import { PerformBookingAction } from "../../src/application/use-cases/bookings/perform-booking-action.use-case.js";
import { CreateReview } from "../../src/application/use-cases/reviews/create-review.use-case.js";
import {
  DeleteReview,
  EditReview,
  RemoveReviewReply,
  ReplyToReview,
  ReviewChanges,
} from "../../src/application/use-cases/reviews/change-review.use-cases.js";
import { noNotifications, type Notifications } from "../../src/application/notifications/notifier.js";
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

describe("changing a review", () => {
  const makeNotifications = () => ({
    ...noNotifications,
    reviewPosted: vi.fn<Notifications["reviewPosted"]>(),
    reviewReplied: vi.fn<Notifications["reviewReplied"]>(),
  });
  let notifications: ReturnType<typeof makeNotifications>;
  let changes: ReviewChanges;

  beforeEach(async () => {
    notifications = makeNotifications();
    changes = new ReviewChanges(providers, bookings, reviews, queries, notifications);
    await bookings.create(makeBooking({ status: BookingStatus.COMPLETED }));
  });

  const post = () =>
    new CreateReview(providers, bookings, reviews, queries, notifications).execute({
      userId: CUSTOMER,
      bookingId: "booking-1",
      rating: 3,
      comment: "OK",
    });
  const edit = (userId: string, rating = 5, comment: string | null = "Better than I said") =>
    new EditReview(changes).execute({ userId, bookingId: "booking-1", rating, comment });
  const reply = (userId: string, text = "Thanks for the feedback!") =>
    new ReplyToReview(changes).execute({ userId, bookingId: "booking-1", reply: text });

  it("tells the provider about a new review", async () => {
    await post();
    expect(notifications.reviewPosted).toHaveBeenCalledWith(
      expect.objectContaining({ id: "booking-1" }),
      { rating: 3, comment: "OK" },
    );
  });

  it("lets the customer edit, and shows each side what they may do", async () => {
    const before = await post();
    expect(before).toMatchObject({ canEditReview: true, canReplyToReview: false });

    const after = await edit(CUSTOMER);
    expect(after.review).toMatchObject({ rating: 5, comment: "Better than I said" });
    expect(after.review?.editedAt).not.toBeNull();

    const asProvider = await reply(PROVIDER_USER);
    expect(asProvider).toMatchObject({ canEditReview: false, canReplyToReview: true });
  });

  it("refuses edits from the provider, hides the review from strangers, and 404s without a review", async () => {
    await expect(edit(CUSTOMER)).rejects.toThrow(NotFoundError);
    await post();
    await expect(edit(PROVIDER_USER)).rejects.toThrow(ForbiddenError);
    await expect(edit(STRANGER)).rejects.toThrow(NotFoundError);
    await expect(reply(CUSTOMER)).rejects.toThrow(ForbiddenError);
    await expect(reply(STRANGER)).rejects.toThrow(NotFoundError);
  });

  it("lets the customer delete their review and write a new one", async () => {
    await post();
    await expect(new DeleteReview(changes).execute({ userId: PROVIDER_USER, bookingId: "booking-1" })).rejects.toThrow(
      ForbiddenError,
    );
    const after = await new DeleteReview(changes).execute({ userId: CUSTOMER, bookingId: "booking-1" });
    expect(after).toMatchObject({ review: null, canReview: true, canEditReview: false });
    expect(reviews.reviews).toHaveLength(0);
    await post();
    expect(reviews.reviews).toHaveLength(1);
  });

  it("emails the customer about the first reply only, and lets the provider remove it", async () => {
    await post();
    const first = await reply(PROVIDER_USER, "  Thanks!  ");
    expect(first.review).toMatchObject({ reply: "Thanks!" });
    await reply(PROVIDER_USER, "Thanks again!");
    expect(notifications.reviewReplied).toHaveBeenCalledTimes(1);
    expect(notifications.reviewReplied).toHaveBeenCalledWith(expect.objectContaining({ id: "booking-1" }), "Thanks!");

    const removed = await new RemoveReviewReply(changes).execute({ userId: PROVIDER_USER, bookingId: "booking-1" });
    expect(removed.review).toMatchObject({ reply: null, repliedAt: null });
  });

  it("keeps the reply when the customer edits afterwards", async () => {
    await post();
    await reply(PROVIDER_USER);
    const after = await edit(CUSTOMER, 4, "Updated");
    expect(after.review).toMatchObject({ rating: 4, comment: "Updated", reply: "Thanks for the feedback!" });
  });
});
