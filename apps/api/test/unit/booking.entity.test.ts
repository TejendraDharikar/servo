import { describe, expect, it } from "vitest";
import { Booking } from "../../src/domain/entities/booking.entity.js";
import { BookingStatus } from "../../src/domain/enums/booking-status.enum.js";
import { ConflictError } from "../../src/domain/errors/conflict.error.js";
import { ForbiddenError } from "../../src/domain/errors/forbidden.error.js";
import { ValidationError } from "../../src/domain/errors/validation.error.js";
import { makeBooking } from "../support/fakes.js";

const now = new Date("2026-06-01T12:00:00Z");
const request = (scheduledAt: Date) =>
  Booking.request({
    id: "b1",
    customerId: "c1",
    providerId: "p1",
    serviceId: "s1",
    scheduledAt,
    address: "  12 Harbor Lane  ",
    details: "   ",
    price: 80,
    durationMinutes: 120,
    cancelWindowHours: 24,
    now,
  });

describe("Booking.request", () => {
  it("creates a pending booking with trimmed text and the price captured", () => {
    const booking = request(new Date("2026-06-02T09:00:00Z"));
    expect(booking.status).toBe(BookingStatus.PENDING);
    expect(booking.address).toBe("12 Harbor Lane");
    expect(booking.details).toBeNull();
    expect(booking.price).toBe(80);
  });

  it("refuses times in the past or right now", () => {
    expect(() => request(now)).toThrow(ValidationError);
    expect(() => request(new Date("2026-05-31T12:00:00Z"))).toThrow("in the future");
  });

  it("refuses times more than a year ahead", () => {
    expect(() => request(new Date("2027-06-02T12:00:00Z"))).toThrow("365 days");
  });
});

describe("Booking lifecycle", () => {
  it.each([
    [BookingStatus.PENDING, "provider", ["accept", "reject", "cancel"]],
    [BookingStatus.PENDING, "customer", ["cancel"]],
    [BookingStatus.ACCEPTED, "provider", ["start", "cancel"]],
    [BookingStatus.ACCEPTED, "customer", ["cancel"]],
    [BookingStatus.IN_PROGRESS, "provider", ["complete"]],
    [BookingStatus.IN_PROGRESS, "customer", []],
    [BookingStatus.COMPLETED, "provider", []],
    [BookingStatus.CANCELLED, "customer", []],
  ] as const)("in %s the %s may %j", (status, actor, actions) => {
    // A job well in the future: nothing about its time limits what can be done.
    expect(Booking.allowedActions(status, actor, new Date("2026-06-05T09:00:00Z"), now)).toEqual(actions);
  });

  it("walks the happy path", () => {
    const booking = makeBooking();
    booking.perform("accept", "provider");
    booking.perform("start", "provider");
    booking.perform("complete", "provider");
    expect(booking.status).toBe(BookingStatus.COMPLETED);
  });

  it("rejects an action by the wrong side", () => {
    expect(() => makeBooking().perform("accept", "customer")).toThrow(ForbiddenError);
  });

  it("rejects an action that doesn't fit the status", () => {
    expect(() => makeBooking().perform("complete", "provider")).toThrow(ConflictError);
    const started = makeBooking({ status: BookingStatus.IN_PROGRESS });
    expect(() => started.perform("cancel", "customer")).toThrow(ConflictError);
  });

  it("is reviewable only by the customer once completed", () => {
    expect(Booking.canBeReviewed(BookingStatus.COMPLETED, "customer")).toBe(true);
    expect(Booking.canBeReviewed(BookingStatus.COMPLETED, "provider")).toBe(false);
    expect(Booking.canBeReviewed(BookingStatus.IN_PROGRESS, "customer")).toBe(false);
  });
});
