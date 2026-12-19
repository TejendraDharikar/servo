import { describe, expect, it } from "vitest";
import {
  DEFAULT_HOURS,
  assertValidJobLength,
  dayAvailability,
  newTimeOff,
  normalizeWeeklyHours,
  slotProblem,
  type Schedule,
} from "../../src/domain/scheduling/availability.js";
import { ValidationError } from "../../src/domain/errors/validation.error.js";
import { parseCalendarDate } from "../../src/domain/values/calendar-date.js";
import { zonedParts, zonedTimeToInstant } from "../../src/domain/values/zoned-time.js";

const KTM = "Asia/Kathmandu"; // UTC+05:45, no daylight saving
const NY = "America/New_York";

/** 08:45 on Monday 1 June 2026 in Kathmandu. */
const NOW = new Date("2026-06-01T03:00:00Z");

const at = (date: string, time: string, timeZone = KTM) => {
  const [h, m] = time.split(":").map(Number);
  return zonedTimeToInstant(date, h * 60 + m, timeZone);
};
const clock = (instants: Date[], timeZone = KTM) =>
  instants.map((i) => {
    const { minute } = zonedParts(i, timeZone);
    return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
  });

function schedule(overrides: Partial<Schedule> = {}): Schedule {
  return { timeZone: KTM, hours: DEFAULT_HOURS, timeOff: [], busy: [], ...overrides };
}

describe("zoned time", () => {
  it("reads the day, weekday and minute on a clock in another zone", () => {
    expect(zonedParts(new Date("2026-06-01T03:00:00Z"), "UTC")).toEqual({ date: "2026-06-01", weekday: 1, minute: 180 });
    expect(zonedParts(new Date("2026-06-01T03:00:00Z"), KTM)).toEqual({ date: "2026-06-01", weekday: 1, minute: 525 });
    // Late evening in New York is already the next day in UTC.
    expect(zonedParts(new Date("2026-06-02T02:00:00Z"), NY)).toMatchObject({ date: "2026-06-01", minute: 22 * 60 });
  });

  it("turns a clock time into an instant, offsets and daylight saving included", () => {
    expect(at("2026-06-01", "10:00", "UTC").toISOString()).toBe("2026-06-01T10:00:00.000Z");
    expect(at("2026-06-01", "10:00").toISOString()).toBe("2026-06-01T04:15:00.000Z");
    expect(at("2026-01-15", "10:00", NY).toISOString()).toBe("2026-01-15T15:00:00.000Z"); // EST
    expect(at("2026-07-15", "10:00", NY).toISOString()).toBe("2026-07-15T14:00:00.000Z"); // EDT
    // 01:30 happens twice when the clocks go back: the first one counts.
    expect(at("2026-11-01", "01:30", NY).toISOString()).toBe("2026-11-01T05:30:00.000Z");
  });
});

describe("job length", () => {
  it("takes quarter hours from 30 minutes to 10 hours", () => {
    for (const ok of [30, 45, 120, 600]) expect(() => assertValidJobLength(ok)).not.toThrow();
    for (const bad of [0, 15, 50, 615, 1.5]) expect(() => assertValidJobLength(bad)).toThrow(ValidationError);
  });
});

describe("weekly hours", () => {
  it("sorts the days and keeps only the fields that matter", () => {
    const hours = normalizeWeeklyHours([
      { weekday: 5, startMinute: 540, endMinute: 1020, extra: 1 } as never,
      { weekday: 1, startMinute: 480, endMinute: 720 },
    ]);
    expect(hours).toEqual([
      { weekday: 1, startMinute: 480, endMinute: 720 },
      { weekday: 5, startMinute: 540, endMinute: 1020 },
    ]);
  });

  it("refuses overlapping windows, odd minutes, and windows shorter than half an hour", () => {
    const day = { weekday: 1, startMinute: 480, endMinute: 720 };
    expect(() => normalizeWeeklyHours([day, day])).toThrow("Monday: 8:00–12:00 and 8:00–12:00 overlap.");
    expect(() => normalizeWeeklyHours([day, { weekday: 1, startMinute: 690, endMinute: 900 }])).toThrow(
      "Monday: 8:00–12:00 and 11:30–15:00 overlap.",
    );
    expect(() => normalizeWeeklyHours([{ ...day, startMinute: 485 }])).toThrow(/quarter past/);
    expect(() => normalizeWeeklyHours([{ ...day, endMinute: 495 }])).toThrow(/at least 30 minutes/);
    expect(() => normalizeWeeklyHours([{ ...day, weekday: 7 }])).toThrow(ValidationError);
    expect(normalizeWeeklyHours([])).toEqual([]);
  });

  it("keeps several windows a day in order, and joins windows that touch", () => {
    const hours = normalizeWeeklyHours([
      { weekday: 1, startMinute: 13 * 60, endMinute: 18 * 60 },
      { weekday: 1, startMinute: 8 * 60, endMinute: 12 * 60 },
      { weekday: 2, startMinute: 8 * 60, endMinute: 12 * 60 },
      { weekday: 2, startMinute: 12 * 60, endMinute: 17 * 60 },
    ]);
    expect(hours).toEqual([
      { weekday: 1, startMinute: 480, endMinute: 720 },
      { weekday: 1, startMinute: 780, endMinute: 1080 },
      { weekday: 2, startMinute: 480, endMinute: 1020 },
    ]);
  });

  it("allows at most four windows a day", () => {
    const window = (hour: number) => ({ weekday: 3, startMinute: hour * 60, endMinute: hour * 60 + 60 });
    expect(normalizeWeeklyHours([8, 10, 12, 14].map(window))).toHaveLength(4);
    expect(() => normalizeWeeklyHours([8, 10, 12, 14, 16].map(window))).toThrow("Wednesday: at most 4 working windows a day.");
  });
});

describe("time off", () => {
  const base = { id: "t1", startDate: "2026-06-10", endDate: "2026-06-12", today: "2026-06-01" };

  it("keeps both days and a trimmed note", () => {
    const period = newTimeOff({ ...base, note: "  Family visit " });
    expect(period).toEqual({
      id: "t1",
      startDate: parseCalendarDate("2026-06-10"),
      endDate: parseCalendarDate("2026-06-12"),
      note: "Family visit",
    });
    expect(newTimeOff({ ...base, note: "   " }).note).toBeNull();
  });

  it("refuses days in the wrong order, time off that's over, and more than a year", () => {
    expect(() => newTimeOff({ ...base, endDate: "2026-06-09" })).toThrow(/before the first/);
    expect(() => newTimeOff({ ...base, startDate: "2026-05-20", endDate: "2026-05-31" })).toThrow(/already over/);
    expect(() => newTimeOff({ ...base, endDate: "2027-06-10" })).toThrow(/at most a year/);
    expect(() => newTimeOff({ ...base, startDate: "2026-02-30" })).toThrow(/real dates/);
    // Started already but not over yet: fine.
    expect(() => newTimeOff({ ...base, startDate: "2026-05-30" })).not.toThrow();
  });
});

describe("whether a job fits", () => {
  const away = { id: "t", startDate: parseCalendarDate("2026-06-05")!, endDate: parseCalendarDate("2026-06-06")!, note: null };
  const busy = [{ start: at("2026-06-02", "12:00"), end: at("2026-06-02", "14:00") }];

  it("needs the whole job inside that day's hours", () => {
    expect(slotProblem(schedule(), at("2026-06-02", "08:00"), 120)).toBeNull();
    expect(slotProblem(schedule(), at("2026-06-02", "18:00"), 120)).toBeNull();
    expect(slotProblem(schedule(), at("2026-06-02", "07:30"), 120)).toBe("outside-hours");
    expect(slotProblem(schedule(), at("2026-06-02", "18:30"), 120)).toBe("outside-hours");
    const noTuesdays = DEFAULT_HOURS.filter((h) => h.weekday !== 2);
    expect(slotProblem(schedule({ hours: noTuesdays }), at("2026-06-02", "10:00"), 60)).toBe("outside-hours");
  });

  it("refuses days off and overlaps, but a job may start when another ends", () => {
    expect(slotProblem(schedule({ timeOff: [away] }), at("2026-06-06", "10:00"), 60)).toBe("away");
    expect(slotProblem(schedule({ timeOff: [away] }), at("2026-06-07", "10:00"), 60)).toBeNull();
    expect(slotProblem(schedule({ busy }), at("2026-06-02", "13:00"), 60)).toBe("taken");
    expect(slotProblem(schedule({ busy }), at("2026-06-02", "11:00"), 120)).toBe("taken");
    expect(slotProblem(schedule({ busy }), at("2026-06-02", "10:00"), 120)).toBeNull();
    expect(slotProblem(schedule({ busy }), at("2026-06-02", "14:00"), 120)).toBeNull();
  });
});

describe("a day's start times", () => {
  it("offers every half hour from opening until the job would run past closing", () => {
    const { status, slots } = dayAvailability(schedule(), "2026-06-02", 120, NOW);
    expect(status).toBe("open");
    expect(slots).toHaveLength(21);
    expect(clock(slots).slice(0, 3)).toEqual(["08:00", "08:30", "09:00"]);
    expect(clock(slots).at(-1)).toBe("18:00");
    expect(slots[0].toISOString()).toBe("2026-06-02T02:15:00.000Z");
  });

  it("gives an hour's notice today and skips times an accepted job covers", () => {
    expect(clock(dayAvailability(schedule(), "2026-06-01", 120, NOW).slots)[0]).toBe("10:00");

    const busy = [{ start: at("2026-06-02", "12:00"), end: at("2026-06-02", "14:00") }];
    const times = clock(dayAvailability(schedule({ busy }), "2026-06-02", 120, NOW).slots);
    expect(times).toContain("10:00");
    expect(times).toContain("14:00");
    expect(times.filter((t) => t > "10:00" && t < "14:00")).toEqual([]);
  });

  it("says why there's nothing to book", () => {
    const away = { id: "t", startDate: parseCalendarDate("2026-06-02")!, endDate: parseCalendarDate("2026-06-02")!, note: null };
    const allDay = [{ start: at("2026-06-02", "08:00"), end: at("2026-06-02", "20:00") }];
    const noTuesdays = DEFAULT_HOURS.filter((h) => h.weekday !== 2);
    expect(dayAvailability(schedule(), "2026-05-31", 60, NOW).status).toBe("past");
    expect(dayAvailability(schedule({ timeOff: [away] }), "2026-06-02", 60, NOW).status).toBe("away");
    expect(dayAvailability(schedule({ hours: noTuesdays }), "2026-06-02", 60, NOW).status).toBe("closed");
    expect(dayAvailability(schedule({ busy: allDay }), "2026-06-02", 60, NOW)).toEqual({ status: "full", slots: [] });
  });

  it("offers times in each window around a break, never across it", () => {
    // Tuesday: 8:00–12:00, lunch, then 13:15–17:00.
    const lunch = schedule({
      hours: [
        { weekday: 2, startMinute: 8 * 60, endMinute: 12 * 60 },
        { weekday: 2, startMinute: 13 * 60 + 15, endMinute: 17 * 60 },
      ],
    });
    const times = clock(dayAvailability(lunch, "2026-06-02", 60, NOW).slots);
    expect(times).toEqual([
      "08:00", "08:30", "09:00", "09:30", "10:00", "10:30", "11:00",
      "13:15", "13:45", "14:15", "14:45", "15:15", "15:45",
    ]);
    expect(slotProblem(lunch, at("2026-06-02", "11:30"), 60)).toBe("outside-hours");
    expect(slotProblem(lunch, at("2026-06-02", "12:30"), 30)).toBe("outside-hours");
    expect(slotProblem(lunch, at("2026-06-02", "13:15"), 60)).toBeNull();
    // A job longer than either window fits nowhere that day.
    expect(dayAvailability(lunch, "2026-06-02", 300, NOW)).toEqual({ status: "full", slots: [] });
  });

  it("leaves out clock times that daylight saving skips", () => {
    // Clocks in New York jump from 02:00 to 03:00 on 8 March 2026.
    const night = schedule({ timeZone: NY, hours: [{ weekday: 0, startMinute: 60, endMinute: 300 }] });
    const { slots } = dayAvailability(night, "2026-03-08", 30, new Date("2026-03-01T00:00:00Z"));
    expect(clock(slots, NY)).toEqual(["01:00", "01:30", "03:00", "03:30", "04:00", "04:30"]);
  });
});
