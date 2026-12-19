import { describe, expect, it } from "vitest";
import {
  RentalRequest,
  staysOverlap,
  type RequestableListing,
} from "../../src/domain/entities/rental-request.entity.js";
import { RoomListing, type RoomListingProps } from "../../src/domain/entities/room-listing.entity.js";
import { RentalStatus, StayType } from "../../src/domain/enums/rental.enum.js";
import { ConflictError } from "../../src/domain/errors/conflict.error.js";
import { ForbiddenError } from "../../src/domain/errors/forbidden.error.js";
import { ValidationError } from "../../src/domain/errors/validation.error.js";
import { addMonths, parseCalendarDate, wholeMonthsBetween } from "../../src/domain/values/calendar-date.js";

const day = (value: string) => {
  const date = parseCalendarDate(value);
  if (!date) throw new Error(`bad test date ${value}`);
  return date;
};

const now = new Date("2026-06-01T12:00:00Z");

const monthly: RequestableListing = {
  id: "l1",
  hostId: "h1",
  hostUserId: "host-user",
  stayType: StayType.MONTHLY,
  price: 650,
  minStay: 3,
  availableFrom: day("2026-06-15"),
  deposit: 650,
  houseRules: "No smoking.",
  isActive: true,
  takenDown: false,
};

const nightly: RequestableListing = { ...monthly, id: "l2", stayType: StayType.NIGHTLY, price: 45, minStay: 2 };

const request = (listing: RequestableListing, start: string, end: string, renterId = "renter") =>
  RentalRequest.request({
    id: "r1",
    listing,
    renterId,
    startDate: day(start),
    endDate: day(end),
    message: "  Quiet, non-smoking  ",
    now,
  });

describe("calendar dates", () => {
  it("rejects days that don't exist", () => {
    expect(parseCalendarDate("2026-02-30")).toBeNull();
    expect(parseCalendarDate("2026-6-1")).toBeNull();
    expect(parseCalendarDate("2026-06-01")?.toISOString()).toBe("2026-06-01T00:00:00.000Z");
  });

  it("adds months, clamping to the end of shorter months", () => {
    expect(addMonths(day("2026-01-31"), 1).toISOString().slice(0, 10)).toBe("2026-02-28");
    expect(wholeMonthsBetween(day("2026-01-31"), day("2026-02-28"))).toBe(1);
    expect(wholeMonthsBetween(day("2026-06-15"), day("2026-09-15"))).toBe(3);
    expect(wholeMonthsBetween(day("2026-06-15"), day("2026-09-16"))).toBeNull();
  });
});

describe("RentalRequest.request", () => {
  it("prices a monthly stay by whole months and trims the message", () => {
    const rental = request(monthly, "2026-06-15", "2026-09-15");
    expect(rental.status).toBe(RentalStatus.PENDING);
    expect(rental.toJSON()).toMatchObject({
      total: 1950,
      price: 650,
      deposit: 650,
      houseRules: "No smoking.",
      message: "Quiet, non-smoking",
      hostId: "h1",
    });
  });

  it("prices a nightly stay by nights", () => {
    expect(request(nightly, "2026-06-20", "2026-06-23").toJSON().total).toBe(135);
  });

  it("refuses monthly stays that aren't whole months", () => {
    expect(() => request(monthly, "2026-06-15", "2026-09-20")).toThrow("whole months");
  });

  it("enforces the minimum and maximum stay", () => {
    expect(() => request(monthly, "2026-06-15", "2026-07-15")).toThrow("minimum stay is 3 months");
    expect(() => request(nightly, "2026-06-20", "2026-06-21")).toThrow("minimum stay is 2 nights");
    expect(() => request(nightly, "2026-06-20", "2026-10-01")).toThrow("90 nights");
  });

  it("refuses dates before the room is available, in the past, or backwards", () => {
    expect(() => request(monthly, "2026-06-01", "2026-09-01")).toThrow("available from Jun 15, 2026");
    expect(() => request({ ...nightly, availableFrom: day("2026-01-01") }, "2026-05-20", "2026-05-25")).toThrow(
      "from today on",
    );
    expect(() => request(nightly, "2026-06-23", "2026-06-20")).toThrow("after the move-in date");
  });

  it("refuses the host's own room and hidden rooms", () => {
    expect(() => request(nightly, "2026-06-20", "2026-06-23", "host-user")).toThrow(ForbiddenError);
    expect(() => request({ ...nightly, isActive: false }, "2026-06-20", "2026-06-23")).toThrow(ValidationError);
  });
});

describe("RentalRequest lifecycle", () => {
  it("offers each side only its own actions", () => {
    expect(RentalRequest.allowedActions(RentalStatus.PENDING, "host")).toEqual(["accept", "decline", "cancel"]);
    expect(RentalRequest.allowedActions(RentalStatus.PENDING, "renter")).toEqual(["cancel"]);
    expect(RentalRequest.allowedActions(RentalStatus.ACCEPTED, "host")).toEqual(["start", "cancel"]);
    expect(RentalRequest.allowedActions(RentalStatus.ACTIVE, "renter")).toEqual([]);
    expect(RentalRequest.allowedActions(RentalStatus.ENDED, "host")).toEqual([]);
  });

  it("walks through accept, start and end", () => {
    const rental = request(nightly, "2026-06-20", "2026-06-23");
    rental.perform("accept", "host", now);
    expect(() => rental.perform("start", "host", now)).toThrow("can be started from Jun 20, 2026");
    rental.perform("start", "host", new Date("2026-06-20T08:00:00Z"));
    rental.perform("end", "host", new Date("2026-06-23T10:00:00Z"));
    expect(rental.status).toBe(RentalStatus.ENDED);
  });

  it("stops renters acting for the host and closed stays changing", () => {
    const rental = request(nightly, "2026-06-20", "2026-06-23");
    expect(() => rental.perform("accept", "renter")).toThrow(ForbiddenError);
    rental.perform("cancel", "renter");
    expect(() => rental.perform("accept", "host")).toThrow(ConflictError);
  });
});

describe("staysOverlap", () => {
  const stay = (start: string, end: string) => ({ startDate: day(start), endDate: day(end) });

  it("treats the move-out day as free for the next renter", () => {
    expect(staysOverlap(stay("2026-06-20", "2026-06-23"), stay("2026-06-23", "2026-06-25"))).toBe(false);
    expect(staysOverlap(stay("2026-06-20", "2026-06-23"), stay("2026-06-22", "2026-06-25"))).toBe(true);
    expect(staysOverlap(stay("2026-06-20", "2026-07-20"), stay("2026-06-25", "2026-06-26"))).toBe(true);
  });
});

describe("RoomListing", () => {
  const props: RoomListingProps = {
    id: "l1",
    hostId: "h1",
    title: "Sunny room",
    description: "A bright room near the park with a desk.",
    area: "Riverside",
    address: "4 Elm Street",
    roomType: "PRIVATE_ROOM",
    stayType: StayType.MONTHLY,
    price: 650,
    deposit: 650,
    availableFrom: day("2026-06-15"),
    minStay: 3,
    furnished: true,
    houseRules: null,
    photos: [],
    isActive: true,
  };

  it("limits the minimum stay by stay type", () => {
    expect(() => new RoomListing({ ...props, minStay: 25 })).toThrow("between 1 and 24 months");
    expect(() => new RoomListing({ ...props, stayType: StayType.NIGHTLY, minStay: 91 })).toThrow("90 nights");
  });

  it("keeps the old values when an update is invalid", () => {
    const listing = new RoomListing(props);
    expect(() => listing.update({ stayType: StayType.NIGHTLY, minStay: 120 })).toThrow(ValidationError);
    expect(listing.stayType).toBe(StayType.MONTHLY);
    listing.update({ price: 700, title: undefined });
    expect(listing.price).toBe(700);
    expect(listing.toJSON().title).toBe("Sunny room");
  });

  it("holds up to 8 different photos, and can swap just the cover", () => {
    const urls = Array.from({ length: 9 }, (_, i) => `https://cdn.example.com/${i}.jpg`);
    expect(() => new RoomListing({ ...props, photos: urls })).toThrow("up to 8 photos");
    expect(() => new RoomListing({ ...props, photos: [urls[0], urls[0]] })).toThrow("only be added once");

    const listing = new RoomListing({ ...props, photos: urls.slice(0, 3) });
    listing.replaceCover(urls[5]);
    expect(listing.toJSON().photos).toEqual([urls[5], urls[1], urls[2]]);
    listing.replaceCover(urls[2]); // already further down: moves up instead of appearing twice
    expect(listing.toJSON().photos).toEqual([urls[2], urls[1]]);
    listing.replaceCover(null);
    expect(listing.toJSON().photos).toEqual([urls[1]]);
  });
});
