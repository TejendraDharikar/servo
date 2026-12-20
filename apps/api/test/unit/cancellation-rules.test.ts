import { describe, expect, it } from "vitest";
import { CANCELLATION_POLICY_INFO } from "@servo/contracts";
import { PerformBookingAction } from "../../src/application/use-cases/bookings/perform-booking-action.use-case.js";
import {
  CANCELLATION_POLICIES,
  CANCEL_WINDOW_HOURS,
  freeCancellationUntil,
  isLateCancellation,
} from "../../src/domain/bookings/cancellation-rules.js";
import { BookingStatus } from "../../src/domain/enums/booking-status.enum.js";
import { ValidationError } from "../../src/domain/errors/validation.error.js";
import { FakeBookingQueries, FakeBookingRepository, FakeProviderRepository, makeBooking } from "../support/fakes.js";

const HOUR = 3_600_000;
const JOB = new Date("2026-06-03T10:00:00Z");
const hoursBefore = (hours: number) => new Date(JOB.getTime() - hours * HOUR);

describe("the policies", () => {
  it("are 4, 24 and 48 hours, as the web app describes them", () => {
    expect(CANCEL_WINDOW_HOURS).toEqual({ FLEXIBLE: 4, STANDARD: 24, STRICT: 48 });
    for (const policy of CANCELLATION_POLICIES) {
      expect(CANCELLATION_POLICY_INFO[policy].hours).toBe(CANCEL_WINDOW_HOURS[policy]);
    }
  });

  it("make cancelling free until the window before the job", () => {
    expect(freeCancellationUntil(JOB, 24)).toEqual(hoursBefore(24));
    expect(freeCancellationUntil(JOB, null)).toBeNull();
  });
});

describe("a late cancellation", () => {
  const accepted = { status: BookingStatus.ACCEPTED, scheduledAt: JOB, cancelWindowHours: 24 };

  it("is one of an accepted job, from the start of the window", () => {
    expect(isLateCancellation(accepted, hoursBefore(25))).toBe(false);
    expect(isLateCancellation(accepted, hoursBefore(24))).toBe(true);
    expect(isLateCancellation(accepted, hoursBefore(2))).toBe(true);
  });

  it("is never one of a request nobody accepted, or of a booking made before there were policies", () => {
    expect(isLateCancellation({ ...accepted, status: BookingStatus.PENDING }, hoursBefore(2))).toBe(false);
    expect(isLateCancellation({ ...accepted, cancelWindowHours: null }, hoursBefore(2))).toBe(false);
  });

  it("is measured from the job's new time after a move", () => {
    const booking = makeBooking({ status: BookingStatus.ACCEPTED, scheduledAt: JOB, cancelWindowHours: 24 });
    booking.moveTo(new Date(JOB.getTime() + 48 * HOUR));
    expect(isLateCancellation(booking.toJSON(), hoursBefore(2))).toBe(false);
  });
});

describe("cancelling", () => {
  const booking = (status = BookingStatus.ACCEPTED as BookingStatus) =>
    makeBooking({ status, scheduledAt: JOB, cancelWindowHours: 24 });

  it("late needs a reason, reported on the reason field", () => {
    const late = booking();
    try {
      late.perform("cancel", "customer", { now: hoursBefore(3) });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ValidationError);
      expect((error as ValidationError).message).toBe("It's less than 24 hours before the job, so say why you're cancelling.");
      expect((error as ValidationError).details).toEqual([{ path: ["reason"], message: expect.any(String) }]);
    }
    expect(() => late.perform("cancel", "customer", { now: hoursBefore(3), reason: "   " })).toThrow(ValidationError);
    expect(late.status).toBe(BookingStatus.ACCEPTED);
  });

  it("records who cancelled, when, why and whether it was late", () => {
    const late = booking();
    late.perform("cancel", "provider", { now: hoursBefore(3), reason: "  Van broke down  " });
    expect(late.status).toBe(BookingStatus.CANCELLED);
    expect(late.cancellation).toEqual({ at: hoursBefore(3), by: "provider", reason: "Van broke down", late: true });

    const early = booking();
    early.perform("cancel", "customer", { now: hoursBefore(30) });
    expect(early.cancellation).toEqual({ at: hoursBefore(30), by: "customer", reason: null, late: false });

    const request = booking(BookingStatus.PENDING);
    request.perform("cancel", "customer", { now: hoursBefore(1) });
    expect(request.cancellation?.late).toBe(false);
  });

  it("refuses a very long reason", () => {
    expect(() => booking().perform("cancel", "customer", { now: hoursBefore(30), reason: "x".repeat(501) })).toThrow(/under 500/);
  });

  it("through the use case, says up front whether it would be late", async () => {
    const bookings = new FakeBookingRepository();
    const providers = new FakeProviderRepository().add("provider-1", "provider-user");
    const queries = new FakeBookingQueries(bookings);
    const soon = new Date(Date.now() + 3 * HOUR);
    await bookings.create(makeBooking({ status: BookingStatus.ACCEPTED, scheduledAt: soon, cancelWindowHours: 24 }));
    const perform = (reason?: string) =>
      new PerformBookingAction(providers, bookings, queries).execute({
        userId: "customer-user",
        bookingId: "booking-1",
        action: "cancel",
        reason,
      });

    const before = await queries.getById("booking-1");
    expect(before?.cancelPolicy?.windowHours).toBe(24);
    await expect(perform()).rejects.toThrow(ValidationError);
    const cancelled = await perform("Sorry, I'm ill");
    expect(cancelled).toMatchObject({
      status: BookingStatus.CANCELLED,
      cancelIsLate: false,
      cancellation: { by: "customer", reason: "Sorry, I'm ill", late: true },
      customerLateCancellations: null,
    });
  });
});
