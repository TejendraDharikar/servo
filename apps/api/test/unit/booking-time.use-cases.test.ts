import { beforeEach, describe, expect, it } from "vitest";
import {
  ChangeBookingTime,
  DecideTimeChange,
  GetBookingAvailability,
  type BookingTimeDependencies,
} from "../../src/application/use-cases/bookings/change-booking-time.use-cases.js";
import { PerformBookingAction } from "../../src/application/use-cases/bookings/perform-booking-action.use-case.js";
import { noNotifications, type Notifications } from "../../src/application/notifications/notifier.js";
import { Booking } from "../../src/domain/entities/booking.entity.js";
import { BookingTimeChange } from "../../src/domain/entities/booking-time-change.entity.js";
import { BookingStatus } from "../../src/domain/enums/booking-status.enum.js";
import { ConflictError } from "../../src/domain/errors/conflict.error.js";
import { ForbiddenError } from "../../src/domain/errors/forbidden.error.js";
import { NotFoundError } from "../../src/domain/errors/not-found.error.js";
import { ValidationError } from "../../src/domain/errors/validation.error.js";
import {
  FakeAvailabilityRepository,
  FakeBookingQueries,
  FakeBookingRepository,
  FakeProviderRepository,
  FakeServiceRepository,
  makeBooking,
} from "../support/fakes.js";

const CUSTOMER = "customer-user";
const PROVIDER_USER = "provider-user";
const STRANGER = "someone-else";
/** 09:00 UTC on Monday 1 June 2026; default hours are 8:00 to 20:00. */
const NOW = new Date("2026-06-01T09:00:00Z");
const at = (iso: string) => new Date(`2026-06-${iso}Z`);
const BOOKED_FOR = at("02T10:00:00");

let bookings: FakeBookingRepository;
let availability: FakeAvailabilityRepository;
let deps: BookingTimeDependencies;
let sent: { proposed: unknown[][]; changed: unknown[][]; declined: unknown[][] };

beforeEach(() => {
  bookings = new FakeBookingRepository();
  availability = new FakeAvailabilityRepository();
  sent = { proposed: [], changed: [], declined: [] };
  const notifications: Notifications = {
    ...noNotifications,
    bookingTimeProposed: (...args) => void sent.proposed.push(args),
    bookingTimeChanged: (...args) => void sent.changed.push(args),
    bookingTimeDeclined: (...args) => void sent.declined.push(args),
  };
  deps = {
    providers: new FakeProviderRepository().add("provider-1", PROVIDER_USER),
    services: new FakeServiceRepository().add({ durationMinutes: 120 }),
    bookings,
    bookingQueries: new FakeBookingQueries(bookings),
    availability,
    scheduling: { timeZone: "UTC", now: () => NOW },
    notifications,
  };
});

const book = (status: BookingStatus = BookingStatus.PENDING) =>
  bookings.create(makeBooking({ status, scheduledAt: BOOKED_FOR, createdAt: NOW, updatedAt: NOW }));

const changeTime = (userId: string, iso: string) =>
  new ChangeBookingTime(deps).execute({ userId, bookingId: "booking-1", scheduledAt: at(iso) });

const decide = (userId: string, action: "accept" | "decline" | "withdraw") =>
  new DecideTimeChange(deps).execute({ userId, bookingId: "booking-1", action });

describe("the rules", () => {
  it("allow changing pending and accepted bookings, until an hour before they start", () => {
    const soon = new Date(NOW.getTime() + 59 * 60_000);
    expect(Booking.canChangeTime(BookingStatus.PENDING, BOOKED_FOR, NOW)).toBe(true);
    expect(Booking.canChangeTime(BookingStatus.ACCEPTED, BOOKED_FOR, NOW)).toBe(true);
    expect(Booking.canChangeTime(BookingStatus.ACCEPTED, soon, NOW)).toBe(false);
    for (const status of [BookingStatus.IN_PROGRESS, BookingStatus.COMPLETED, BookingStatus.CANCELLED, BookingStatus.REJECTED]) {
      expect(Booking.canChangeTime(status, BOOKED_FOR, NOW)).toBe(false);
    }
  });

  it("need a new time at least an hour off, and not the current one", () => {
    const booking = makeBooking({ scheduledAt: BOOKED_FOR });
    expect(() => booking.assertCanMoveTo(at("01T09:30:00"), NOW)).toThrow(/at least an hour from now/);
    expect(() => booking.assertCanMoveTo(BOOKED_FOR, NOW)).toThrow(/booked for already/);
    expect(() => booking.assertCanMoveTo(new Date("2027-07-01T10:00:00Z"), NOW)).toThrow(/365 days ahead/);
    expect(() => booking.assertCanMoveTo(at("01T10:00:00"), NOW)).not.toThrow();
  });

  it("let the asker withdraw, and the other side accept or decline while the time is still possible", () => {
    const change = { status: "PROPOSED" as const, proposedBy: "customer" as const, fromAt: BOOKED_FOR, toAt: at("03T10:00:00") };
    expect(BookingTimeChange.actionsFor(change, "customer", BOOKED_FOR, NOW)).toEqual(["withdraw"]);
    expect(BookingTimeChange.actionsFor(change, "provider", BOOKED_FOR, NOW)).toEqual(["accept", "decline"]);
    const late = at("03T09:30:00");
    expect(BookingTimeChange.actionsFor(change, "provider", BOOKED_FOR, late)).toEqual(["decline"]);
    expect(BookingTimeChange.actionsFor({ ...change, status: "DECLINED" }, "provider", BOOKED_FOR, NOW)).toEqual([]);
  });

  it("keep each side to its own answers", () => {
    const make = () =>
      BookingTimeChange.propose({ id: "c", bookingId: "b", fromAt: BOOKED_FOR, toAt: at("03T10:00:00"), by: "customer", now: NOW });
    expect(() => make().decide("accept", "customer", BOOKED_FOR, NOW)).toThrow(ForbiddenError);
    expect(() => make().decide("withdraw", "provider", BOOKED_FOR, NOW)).toThrow(ForbiddenError);
    const answered = make();
    answered.decide("decline", "provider", BOOKED_FOR, NOW);
    expect(answered.status).toBe("DECLINED");
    expect(() => answered.decide("accept", "provider", BOOKED_FOR, NOW)).toThrow(ConflictError);
  });
});

describe("a customer changing a request the provider hasn't answered", () => {
  it("moves it at once and tells the provider", async () => {
    await book();
    const result = await changeTime(CUSTOMER, "03T14:00:00");
    expect(result).toMatchObject({ status: BookingStatus.PENDING, scheduledAt: "2026-06-03T14:00:00.000Z", timeChange: null });
    expect(result.moves).toEqual([
      expect.objectContaining({ from: BOOKED_FOR.toISOString(), to: "2026-06-03T14:00:00.000Z", by: "customer" }),
    ]);
    expect(sent.changed).toEqual([[expect.anything(), { from: BOOKED_FOR.toISOString(), by: "customer", how: "moved" }]]);
    expect(sent.proposed).toEqual([]);
  });
});

describe("asking for a new time on an accepted job", () => {
  it("keeps the booking's time until the other side accepts", async () => {
    await book(BookingStatus.ACCEPTED);
    const asked = await changeTime(CUSTOMER, "03T14:00:00");
    expect(asked.scheduledAt).toBe(BOOKED_FOR.toISOString());
    expect(asked.timeChange).toMatchObject({ toAt: "2026-06-03T14:00:00.000Z", proposedBy: "customer", stillPossible: true });
    expect(asked.timeChangeActions).toEqual(["withdraw"]);
    expect(asked.canChangeTime).toBe(true);
    expect(sent.proposed).toHaveLength(1);

    const accepted = await decide(PROVIDER_USER, "accept");
    expect(accepted).toMatchObject({ status: BookingStatus.ACCEPTED, scheduledAt: "2026-06-03T14:00:00.000Z", timeChange: null });
    expect(accepted.moves).toHaveLength(1);
    expect(sent.changed).toEqual([
      [expect.anything(), { from: BOOKED_FOR.toISOString(), by: "customer", how: "accepted", confirmed: false }],
    ]);
  });

  it("can be declined, which tells the one who asked, or withdrawn, which tells nobody", async () => {
    await book(BookingStatus.ACCEPTED);
    await changeTime(PROVIDER_USER, "03T14:00:00");
    const declined = await decide(CUSTOMER, "decline");
    expect(declined).toMatchObject({ scheduledAt: BOOKED_FOR.toISOString(), timeChange: null, moves: [] });
    expect(sent.declined).toEqual([[expect.anything(), "2026-06-03T14:00:00.000Z", "provider"]]);

    await changeTime(PROVIDER_USER, "03T15:00:00");
    await expect(decide(PROVIDER_USER, "withdraw")).resolves.toMatchObject({ timeChange: null });
    expect(sent.declined).toHaveLength(1);
  });

  it("waits for an answer to the other side's request, and replaces the asker's own", async () => {
    await book(BookingStatus.ACCEPTED);
    await changeTime(CUSTOMER, "03T14:00:00");
    await expect(changeTime(PROVIDER_USER, "03T16:00:00")).rejects.toThrow(/customer has asked for a new time/);

    const replaced = await changeTime(CUSTOMER, "03T15:00:00");
    expect(replaced.timeChange?.toAt).toBe("2026-06-03T15:00:00.000Z");
    expect([...bookings.timeChanges.values()].map((c) => c.status).sort()).toEqual(["PROPOSED", "WITHDRAWN"]);
  });

  it("can't be accepted once the time asked for is too close, only declined", async () => {
    await book(BookingStatus.ACCEPTED);
    await changeTime(CUSTOMER, "01T12:00:00");
    deps.scheduling.now = () => at("01T11:30:00");
    await expect(decide(PROVIDER_USER, "accept")).rejects.toThrow(/too close now/);
    // The provider can ask for their own time instead; the old request lapses.
    await expect(changeTime(PROVIDER_USER, "03T10:00:00")).resolves.toMatchObject({ timeChange: { proposedBy: "provider" } });
  });

  it("is refused when the provider has taken that time meanwhile", async () => {
    await book(BookingStatus.ACCEPTED);
    await changeTime(CUSTOMER, "03T14:00:00");
    bookings.refuseNextAccept = true;
    await expect(decide(PROVIDER_USER, "accept")).rejects.toThrow(/You have another job at that time now/);
  });

  it("lapses when the booking is cancelled", async () => {
    await book(BookingStatus.ACCEPTED);
    await changeTime(CUSTOMER, "03T14:00:00");
    const cancelled = await new PerformBookingAction(deps.providers, bookings, deps.bookingQueries, noNotifications, () => NOW).execute({
      userId: CUSTOMER,
      bookingId: "booking-1",
      action: "cancel",
    });
    expect(cancelled).toMatchObject({ timeChange: null, canChangeTime: false, timeChangeActions: [] });
    await expect(decide(PROVIDER_USER, "accept")).rejects.toThrow(/no new time waiting/);
  });
});

describe("a provider offering another time for a request", () => {
  it("confirms the booking when the customer accepts it", async () => {
    await book();
    const offered = await changeTime(PROVIDER_USER, "03T14:00:00");
    expect(offered).toMatchObject({ status: BookingStatus.PENDING, timeChangeActions: ["withdraw"] });

    const accepted = await decide(CUSTOMER, "accept");
    expect(accepted).toMatchObject({ status: BookingStatus.ACCEPTED, scheduledAt: "2026-06-03T14:00:00.000Z" });
    expect(sent.changed).toEqual([
      [expect.anything(), { from: BOOKED_FOR.toISOString(), by: "provider", how: "accepted", confirmed: true }],
    ]);
  });

  it("blocks the customer's own changes until they answer it", async () => {
    await book();
    await changeTime(PROVIDER_USER, "03T14:00:00");
    await expect(changeTime(CUSTOMER, "03T16:00:00")).rejects.toThrow(/provider has asked for a new time/);
  });
});

describe("the new time", () => {
  it("must fit the provider's hours and time off", async () => {
    await book(BookingStatus.ACCEPTED);
    await expect(changeTime(CUSTOMER, "03T19:00:00")).rejects.toThrow(/doesn't take jobs at that time/);
    await expect(changeTime(PROVIDER_USER, "03T19:00:00")).rejects.toThrow(/outside your hours/);
    availability.timeOff = [{ id: "t", startDate: at("03T00:00:00"), endDate: at("03T00:00:00"), note: null }];
    await expect(changeTime(CUSTOMER, "03T10:00:00")).rejects.toThrow(/away that day/);
  });

  it("can't overlap another held job, but may overlap the booking's own time", async () => {
    await book(BookingStatus.ACCEPTED);
    availability.busy = [
      { start: BOOKED_FOR, end: at("02T12:00:00"), bookingId: "booking-1" },
      { start: at("02T13:00:00"), end: at("02T15:00:00"), bookingId: "other" },
    ];
    await expect(changeTime(CUSTOMER, "02T12:00:00")).rejects.toThrow(/just been taken/);
    await expect(changeTime(CUSTOMER, "02T11:00:00")).resolves.toMatchObject({ timeChange: { toAt: "2026-06-02T11:00:00.000Z" } });
  });

  it("is offered from the booking's free times, without its current start", async () => {
    await book(BookingStatus.ACCEPTED);
    availability.busy = [{ start: BOOKED_FOR, end: at("02T12:00:00"), bookingId: "booking-1" }];
    const day = await new GetBookingAvailability(deps).execute({ userId: CUSTOMER, bookingId: "booking-1", date: "2026-06-02" });
    expect(day.durationMinutes).toBe(120);
    expect(day.slots).toContain("2026-06-02T10:30:00.000Z");
    expect(day.slots).not.toContain(BOOKED_FOR.toISOString());
  });

  it("is only for the booking's two sides", async () => {
    await book(BookingStatus.ACCEPTED);
    await expect(changeTime(STRANGER, "03T14:00:00")).rejects.toThrow(NotFoundError);
    await expect(
      new GetBookingAvailability(deps).execute({ userId: STRANGER, bookingId: "booking-1", date: "2026-06-03" }),
    ).rejects.toThrow(NotFoundError);
  });

  it("can't be asked for once the job has started", async () => {
    await book(BookingStatus.IN_PROGRESS);
    await expect(changeTime(CUSTOMER, "03T14:00:00")).rejects.toThrow(/in progress, so its time can't be changed/);
  });

  it("refuses a time too soon", async () => {
    await book(BookingStatus.ACCEPTED);
    await expect(changeTime(CUSTOMER, "01T09:30:00")).rejects.toThrow(ValidationError);
  });
});
