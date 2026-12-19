import { beforeEach, describe, expect, it } from "vitest";
import type { ServiceRepository } from "../../src/application/ports/index.js";
import {
  AddTimeOff,
  GetMyAvailability,
  GetServiceAvailability,
  RemoveTimeOff,
  SetWorkingHours,
} from "../../src/application/use-cases/availability/availability.use-cases.js";
import { CreateBooking } from "../../src/application/use-cases/bookings/create-booking.use-case.js";
import { PerformBookingAction } from "../../src/application/use-cases/bookings/perform-booking-action.use-case.js";
import { Service } from "../../src/domain/entities/service.entity.js";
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
  makeBooking,
} from "../support/fakes.js";

const PROVIDER_USER = "provider-user";
const CUSTOMER = "customer-user";
/** 09:00 UTC on Monday 1 June 2026. */
const NOW = new Date("2026-06-01T09:00:00Z");
const settings = { timeZone: "UTC", now: () => NOW };

class FakeServiceRepository implements ServiceRepository {
  readonly services = new Map<string, Service>();
  add(overrides: Partial<ConstructorParameters<typeof Service>[0]> = {}) {
    const service = new Service({
      id: "service-1",
      providerId: "provider-1",
      categoryId: "c",
      name: "Window washing",
      price: 50,
      durationMinutes: 90,
      isActive: true,
      hours: null,
      createdAt: NOW,
      updatedAt: NOW,
      ...overrides,
    });
    this.services.set(service.id, service);
    return this;
  }
  async findById(id: string) {
    return this.services.get(id) ?? null;
  }
  async create(service: Service) {
    return service;
  }
  async update(service: Service) {
    return service;
  }
  async delete() {}
  async hasBookings() {
    return false;
  }
}

let providers: FakeProviderRepository;
let services: FakeServiceRepository;
let availability: FakeAvailabilityRepository;
let bookings: FakeBookingRepository;
let queries: FakeBookingQueries;

beforeEach(() => {
  providers = new FakeProviderRepository().add("provider-1", PROVIDER_USER);
  services = new FakeServiceRepository().add();
  availability = new FakeAvailabilityRepository();
  bookings = new FakeBookingRepository();
  queries = new FakeBookingQueries(bookings);
});

describe("the provider's schedule", () => {
  it("starts on the default hours, then uses the ones they save", async () => {
    const before = await new GetMyAvailability(providers, availability, settings).execute({ userId: PROVIDER_USER });
    expect(before).toMatchObject({ timeZone: "UTC", usesDefaultHours: true, timeOff: [] });
    expect(before.hours).toHaveLength(7);

    const after = await new SetWorkingHours(providers, availability, settings).execute({
      userId: PROVIDER_USER,
      hours: [
        { weekday: 3, startMinute: 600, endMinute: 900 },
        { weekday: 1, startMinute: 540, endMinute: 1020 },
      ],
    });
    expect(after.usesDefaultHours).toBe(false);
    expect(after.hours.map((h) => h.weekday)).toEqual([1, 3]);
  });

  it("is only for providers", async () => {
    await expect(new GetMyAvailability(providers, availability, settings).execute({ userId: CUSTOMER })).rejects.toThrow(
      ForbiddenError,
    );
  });

  it("adds and removes time off", async () => {
    const add = new AddTimeOff(providers, availability, settings);
    const added = await add.execute({ userId: PROVIDER_USER, startDate: "2026-06-10", endDate: "2026-06-12", note: "Trip" });
    expect(added.timeOff).toEqual([{ id: expect.any(String), startDate: "2026-06-10", endDate: "2026-06-12", note: "Trip" }]);

    const remove = new RemoveTimeOff(providers, availability, settings);
    const removed = await remove.execute({ userId: PROVIDER_USER, timeOffId: added.timeOff[0].id });
    expect(removed.timeOff).toEqual([]);
    await expect(remove.execute({ userId: PROVIDER_USER, timeOffId: "missing" })).rejects.toThrow(NotFoundError);
  });

  it("refuses time off over a job they've accepted, counting every hour of those days", async () => {
    availability.busy = [{ start: new Date("2026-06-12T22:00:00Z"), end: new Date("2026-06-12T23:30:00Z") }];
    const add = new AddTimeOff(providers, availability, settings);
    await expect(add.execute({ userId: PROVIDER_USER, startDate: "2026-06-10", endDate: "2026-06-12" })).rejects.toThrow(
      /an accepted job on those days/,
    );
    expect(availability.queries.at(-1)?.busyBetween).toEqual({
      from: new Date("2026-06-10T00:00:00Z"),
      to: new Date("2026-06-13T00:00:00Z"),
    });
    // The day after is free.
    await expect(add.execute({ userId: PROVIDER_USER, startDate: "2026-06-13", endDate: "2026-06-14" })).resolves.toBeTruthy();
  });
});

describe("GetServiceAvailability", () => {
  const get = (date: string) =>
    new GetServiceAvailability(services, availability, settings).execute({ serviceId: "service-1", date });

  it("lists start times that fit the service's length", async () => {
    const day = await get("2026-06-02");
    expect(day).toMatchObject({ date: "2026-06-02", timeZone: "UTC", durationMinutes: 90, status: "open" });
    expect(day.slots[0]).toBe("2026-06-02T08:00:00.000Z");
    // 90 minutes must end by 20:00.
    expect(day.slots.at(-1)).toBe("2026-06-02T18:30:00.000Z");
  });

  it("hides inactive services and refuses dates out of range", async () => {
    await expect(get("2027-06-03")).rejects.toThrow(/365 days ahead/);
    await expect(get("2026-02-31")).rejects.toThrow(ValidationError);
    services.add({ isActive: false });
    await expect(get("2026-06-02")).rejects.toThrow(NotFoundError);
  });

  it("offers a service with its own hours only when both it and the provider are available", async () => {
    // The provider works 8:00–12:00 and 13:00–20:00 on Tuesdays (2 June 2026 is a Tuesday).
    await availability.replaceHours("provider-1", [
      { weekday: 2, startMinute: 8 * 60, endMinute: 12 * 60 },
      { weekday: 2, startMinute: 13 * 60, endMinute: 20 * 60 },
    ]);
    // The service only runs 10:00–16:00 on Tuesdays and Wednesdays.
    services.add({
      hours: [
        { weekday: 2, startMinute: 10 * 60, endMinute: 16 * 60 },
        { weekday: 3, startMinute: 10 * 60, endMinute: 16 * 60 },
      ],
    });
    const tuesday = await get("2026-06-02");
    expect(tuesday.slots.map((s) => s.slice(11, 16))).toEqual(["10:00", "10:30", "13:00", "13:30", "14:00", "14:30"]);
    // The provider doesn't work Wednesdays, whatever the service says; Mondays the service is off.
    expect(await get("2026-06-03")).toMatchObject({ status: "closed", slots: [] });
    expect(await get("2026-06-08")).toMatchObject({ status: "closed", slots: [] });
  });
});

describe("CreateBooking", () => {
  const book = (scheduledAt: string) =>
    new CreateBooking(services, bookings, queries, availability, settings).execute({
      userId: CUSTOMER,
      serviceId: "service-1",
      scheduledAt: new Date(scheduledAt),
      address: "12 Harbor Lane",
    });

  it("holds the service's length", async () => {
    const booking = await book("2026-06-02T10:00:00Z");
    expect(booking.durationMinutes).toBe(90);
    expect(booking.status).toBe(BookingStatus.PENDING);
  });

  it("refuses times outside the provider's hours or on their days off", async () => {
    await expect(book("2026-06-02T07:00:00Z")).rejects.toThrow(/doesn't take jobs at that time/);
    await expect(book("2026-06-02T19:00:00Z")).rejects.toThrow(/doesn't take jobs at that time/);
    availability.timeOff = [
      { id: "t", startDate: new Date("2026-06-02T00:00:00Z"), endDate: new Date("2026-06-02T00:00:00Z"), note: null },
    ];
    await expect(book("2026-06-02T10:00:00Z")).rejects.toThrow(/away that day/);
  });

  it("refuses a time outside the service's own hours", async () => {
    services.add({ hours: [{ weekday: 2, startMinute: 14 * 60, endMinute: 18 * 60 }] });
    await expect(book("2026-06-02T10:00:00Z")).rejects.toThrow(/doesn't take jobs at that time/);
    expect((await book("2026-06-02T14:00:00Z")).status).toBe(BookingStatus.PENDING);
  });

  it("refuses a time the provider has already given to someone", async () => {
    availability.busy = [{ start: new Date("2026-06-02T11:00:00Z"), end: new Date("2026-06-02T13:00:00Z") }];
    await expect(book("2026-06-02T10:00:00Z")).rejects.toThrow(ConflictError);
    await expect(book("2026-06-02T13:00:00Z")).resolves.toMatchObject({ status: BookingStatus.PENDING });
  });
});

describe("accepting", () => {
  it("is refused when the provider already has a job at that time", async () => {
    await bookings.create(makeBooking());
    bookings.refuseNextAccept = true;
    const accept = new PerformBookingAction(providers, bookings, queries).execute({
      userId: PROVIDER_USER,
      bookingId: "booking-1",
      action: "accept",
    });
    await expect(accept).rejects.toThrow(/already have a job at that time/);
    expect(bookings.bookings.get("booking-1")?.status).toBe(BookingStatus.PENDING);
  });
});
