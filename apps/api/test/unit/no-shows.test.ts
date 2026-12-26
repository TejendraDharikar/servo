import { describe, expect, it } from "vitest";
import { Booking } from "../../src/domain/entities/booking.entity.js";
import { BookingStatus } from "../../src/domain/enums/booking-status.enum.js";
import { ConflictError } from "../../src/domain/errors/conflict.error.js";
import { ForbiddenError } from "../../src/domain/errors/forbidden.error.js";
import { ValidationError } from "../../src/domain/errors/validation.error.js";
import {
  NO_SHOW_GRACE_MINUTES,
  absentSide,
  canReportNoShow,
  noShowDisputeClosesAt,
  noShowReportClosesAt,
  noShowReportOpensAt,
} from "../../src/domain/bookings/no-show-rules.js";
import { threadClosedReason } from "../../src/domain/messaging/thread-rules.js";
import { makeBooking } from "../support/fakes.js";

const MINUTE = 60_000;
const DAY = 86_400_000;
const START = new Date("2026-06-10T10:00:00Z");
const after = (ms: number) => new Date(START.getTime() + ms);
const accepted = () => makeBooking({ status: BookingStatus.ACCEPTED, scheduledAt: START });

/** A booking the `reportedBy` side reported as a no-show at `reportedAt`. */
function reported(reportedBy: "customer" | "provider", reportedAt = after(2 * 60 * MINUTE)) {
  const booking = accepted();
  booking.perform("no-show", reportedBy, { now: reportedAt });
  return booking;
}

describe("when a no-show can be reported", () => {
  it("opens 30 minutes after the start time and closes 7 days after it", () => {
    expect(NO_SHOW_GRACE_MINUTES).toBe(30);
    expect(noShowReportOpensAt(START)).toEqual(after(30 * MINUTE));
    expect(noShowReportClosesAt(START)).toEqual(after(7 * DAY));
    expect(canReportNoShow(BookingStatus.ACCEPTED, START, after(30 * MINUTE - 1))).toBe(false);
    expect(canReportNoShow(BookingStatus.ACCEPTED, START, after(30 * MINUTE))).toBe(true);
    expect(canReportNoShow(BookingStatus.ACCEPTED, START, after(7 * DAY))).toBe(true);
    expect(canReportNoShow(BookingStatus.ACCEPTED, START, after(7 * DAY + 1))).toBe(false);
  });

  it("is only for accepted jobs nobody started", () => {
    for (const status of [BookingStatus.PENDING, BookingStatus.IN_PROGRESS, BookingStatus.COMPLETED, BookingStatus.CANCELLED]) {
      expect(canReportNoShow(status, START, after(DAY))).toBe(false);
    }
  });

  it("is offered to both sides, and replaces cancelling once the time has passed", () => {
    expect(Booking.allowedActions(BookingStatus.ACCEPTED, "customer", START, after(-MINUTE))).toEqual(["cancel"]);
    expect(Booking.allowedActions(BookingStatus.ACCEPTED, "customer", START, START)).toEqual([]);
    expect(Booking.allowedActions(BookingStatus.ACCEPTED, "provider", START, after(10 * MINUTE))).toEqual(["start"]);
    expect(Booking.allowedActions(BookingStatus.ACCEPTED, "customer", START, after(DAY))).toEqual(["no-show"]);
    expect(Booking.allowedActions(BookingStatus.ACCEPTED, "provider", START, after(DAY))).toEqual(["start", "no-show"]);
    // A request nobody accepted can still be cancelled or declined after its time.
    expect(Booking.allowedActions(BookingStatus.PENDING, "provider", START, after(DAY))).toEqual(["accept", "reject", "cancel"]);
  });
});

describe("reporting a no-show", () => {
  it("closes the booking and records who reported it, when, and the note", () => {
    const booking = accepted();
    booking.perform("no-show", "provider", { now: after(DAY), reason: "  Nobody answered the door.  " });
    expect(booking.status).toBe(BookingStatus.NO_SHOW);
    expect(booking.noShow).toEqual({
      reportedAt: after(DAY),
      reportedBy: "provider",
      note: "Nobody answered the door.",
      disputedAt: null,
      disputeNote: null,
    });
    expect(absentSide(booking.noShow!.reportedBy)).toBe("customer");
  });

  it("refuses to report too early or too late, or to cancel after the start time", () => {
    expect(() => accepted().perform("no-show", "customer", { now: after(10 * MINUTE) })).toThrow(
      "You can report a no-show from 30 minutes after the start time.",
    );
    expect(() => accepted().perform("no-show", "customer", { now: after(8 * DAY) })).toThrow(ConflictError);
    expect(() => accepted().perform("cancel", "customer", { now: after(MINUTE), reason: "Sorry" })).toThrow(
      /start time has passed/,
    );
  });

  it("keeps the note short", () => {
    expect(() => accepted().perform("no-show", "customer", { now: after(DAY), reason: "x".repeat(501) })).toThrow(ValidationError);
  });
});

describe("disputing a report", () => {
  it("is for the other side, once, within 7 days, with a note", () => {
    const booking = reported("customer");
    const reportedAt = booking.noShow!.reportedAt;
    expect(noShowDisputeClosesAt(reportedAt)).toEqual(new Date(reportedAt.getTime() + 7 * DAY));
    expect(Booking.canDisputeNoShow(booking.status, booking.noShow, "customer", after(DAY))).toBe(false);
    expect(Booking.canDisputeNoShow(booking.status, booking.noShow, "provider", after(DAY))).toBe(true);

    expect(() => booking.disputeNoShow("customer", "They lie", after(DAY))).toThrow(ForbiddenError);
    expect(() => booking.disputeNoShow("provider", "   ", after(DAY))).toThrow(ValidationError);
    booking.disputeNoShow("provider", " I was at the door at ten. ", after(DAY));
    expect(booking.noShow).toMatchObject({ disputedAt: after(DAY), disputeNote: "I was at the door at ten." });
    expect(() => booking.disputeNoShow("provider", "Again", after(DAY))).toThrow(ConflictError);
  });

  it("closes 7 days after the report", () => {
    const booking = reported("provider");
    const tooLate = new Date(booking.noShow!.reportedAt.getTime() + 7 * DAY + 1);
    expect(Booking.canDisputeNoShow(booking.status, booking.noShow, "customer", tooLate)).toBe(false);
    expect(() => booking.disputeNoShow("customer", "I was there", tooLate)).toThrow(/7 days/);
  });

  it("needs a report", () => {
    expect(() => accepted().disputeNoShow("customer", "Nothing to dispute")).toThrow(ConflictError);
  });
});

describe("messages after a no-show", () => {
  const state = (finishedAt: Date, now: Date) =>
    threadClosedReason({ kind: "booking", status: "NO_SHOW", finishedAt, otherDeleted: false, now });

  it("stay open for two weeks after the report, so the two sides can sort it out", () => {
    expect(state(START, after(14 * DAY))).toBeNull();
    expect(state(START, after(15 * DAY))).toBe("Messages close 14 days after a no-show is reported.");
  });
});
