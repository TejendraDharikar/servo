import { describe, expect, it } from "vitest";
import {
  nextFreeTimes,
  searchWindow,
  type SearchableService,
} from "../../src/application/use-cases/catalog/search-availability.js";
import { firstFreeStart, type Schedule } from "../../src/domain/scheduling/availability.js";
import { ValidationError } from "../../src/domain/errors/validation.error.js";
import { FakeAvailabilityRepository } from "../support/fakes.js";

// A Monday, 09:00 UTC.
const NOW = new Date("2026-06-01T09:00:00Z");
const settings = { timeZone: "UTC", now: () => NOW };

describe("the days search looks at", () => {
  it("are the next 14, today included, when none are asked for", () => {
    const window = searchWindow({}, settings);
    expect(window.filtered).toBe(false);
    expect(window.days).toHaveLength(14);
    expect(window.days[0]).toBe("2026-06-01");
    expect(window.days.at(-1)).toBe("2026-06-14");
  });

  it("are the ones asked for, one day if there's no last day", () => {
    expect(searchWindow({ availableFrom: "2026-06-03" }, settings)).toEqual({ days: ["2026-06-03"], filtered: true });
    expect(searchWindow({ availableFrom: "2026-06-01", availableTo: "2026-06-14" }, settings).days).toHaveLength(14);
  });

  it("leave out days already past, as a visitor's today can be yesterday here", () => {
    expect(searchWindow({ availableFrom: "2026-05-31", availableTo: "2026-06-02" }, settings).days).toEqual([
      "2026-06-01",
      "2026-06-02",
    ]);
  });

  it("can't be all in the past, end before they start, run past 14 days, or end without a start", () => {
    expect(() => searchWindow({ availableFrom: "2026-05-31" }, settings)).toThrow("Choose today or a later day.");
    expect(() => searchWindow({ availableFrom: "2026-06-05", availableTo: "2026-06-04" }, settings)).toThrow(ValidationError);
    expect(() => searchWindow({ availableFrom: "2026-06-01", availableTo: "2026-06-15" }, settings)).toThrow("14 days");
    expect(() => searchWindow({ availableTo: "2026-06-04" }, settings)).toThrow("first day");
    expect(() => searchWindow({ availableFrom: "2026-02-30" }, settings)).toThrow("real dates");
  });
});

describe("the first free start", () => {
  const schedule = (overrides: Partial<Schedule> = {}): Schedule => ({
    timeZone: "UTC",
    hours: [1, 2, 3].map((weekday) => ({ weekday, startMinute: 9 * 60, endMinute: 17 * 60 })),
    timeOff: [],
    busy: [],
    ...overrides,
  });

  it("keeps an hour's notice today, and skips days off and full days", () => {
    const days = ["2026-06-01", "2026-06-02", "2026-06-03"];
    expect(firstFreeStart(schedule(), days, 60, NOW)).toEqual(new Date("2026-06-01T10:00:00Z"));
    // Busy all Monday afternoon too: Tuesday.
    const busyMonday = { start: new Date("2026-06-01T09:00:00Z"), end: new Date("2026-06-01T17:00:00Z") };
    expect(firstFreeStart(schedule({ busy: [busyMonday] }), days, 60, NOW)).toEqual(new Date("2026-06-02T09:00:00Z"));
    // Away Tuesday as well: Wednesday.
    const away = { id: "t1", startDate: new Date("2026-06-02T00:00:00Z"), endDate: new Date("2026-06-02T00:00:00Z"), note: null };
    expect(firstFreeStart(schedule({ busy: [busyMonday], timeOff: [away] }), days, 60, NOW)).toEqual(
      new Date("2026-06-03T09:00:00Z"),
    );
    // Thursday to Saturday aren't working days.
    expect(firstFreeStart(schedule(), ["2026-06-04", "2026-06-05", "2026-06-06"], 60, NOW)).toBeNull();
  });
});

describe("free times for several services", () => {
  it("reads each provider's schedule once, and narrows it to each service's own hours", async () => {
    const availability = new FakeAvailabilityRepository();
    const services: SearchableService[] = [
      { id: "any-time", providerId: "p1", durationMinutes: 60, hours: null },
      // Only on Tuesday afternoons.
      { id: "tuesdays", providerId: "p1", durationMinutes: 120, hours: [{ weekday: 2, startMinute: 13 * 60, endMinute: 17 * 60 }] },
    ];
    const times = await nextFreeTimes(availability, settings, services, searchWindow({}, settings));
    expect(availability.queries).toHaveLength(1);
    expect(times.get("any-time")).toEqual(new Date("2026-06-01T10:00:00Z"));
    expect(times.get("tuesdays")).toEqual(new Date("2026-06-02T13:00:00Z"));
  });
});
