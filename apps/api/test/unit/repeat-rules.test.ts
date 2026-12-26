import { describe, expect, it } from "vitest";
import { assertRepeatEveryWeeks, nextRepeatAt } from "../../src/domain/bookings/repeat-rules.js";
import { ValidationError } from "../../src/domain/errors/validation.error.js";

const NEW_YORK = "America/New_York";
// Tuesday Oct 27 2026, 10:00 in New York (summer time, UTC-4).
const anchorAt = new Date("2026-10-27T14:00:00.000Z");
const before = new Date("2026-10-26T12:00:00.000Z");

describe("nextRepeatAt", () => {
  it("keeps the weekday and clock time when the clocks change", () => {
    // Nov 3 is after the change to winter time (UTC-5): still 10:00 there.
    expect(nextRepeatAt({ anchorAt, everyWeeks: 1 }, anchorAt, before, NEW_YORK)).toEqual(new Date("2026-11-03T15:00:00.000Z"));
    expect(nextRepeatAt({ anchorAt, everyWeeks: 4 }, anchorAt, before, NEW_YORK)).toEqual(new Date("2026-11-24T15:00:00.000Z"));
  });

  it("follows the first job's weekday, not a job that was moved", () => {
    // The second job (Nov 3) was moved to Wednesday Nov 4: the third is still Tuesday Nov 10.
    const moved = new Date("2026-11-04T15:00:00.000Z");
    expect(nextRepeatAt({ anchorAt, everyWeeks: 1 }, moved, before, NEW_YORK)).toEqual(new Date("2026-11-10T15:00:00.000Z"));
    // Moved six days later, to Monday Nov 9: Tuesday Nov 10 is too close, so Nov 17.
    const late = new Date("2026-11-09T15:00:00.000Z");
    expect(nextRepeatAt({ anchorAt, everyWeeks: 1 }, late, before, NEW_YORK)).toEqual(new Date("2026-11-17T15:00:00.000Z"));
  });

  it("skips times that have passed or are within the hour's notice", () => {
    // Done long after its time: the next one is the first that's still ahead.
    const now = new Date("2026-12-01T14:30:00.000Z"); // Tuesday, 9:30 in New York
    expect(nextRepeatAt({ anchorAt, everyWeeks: 1 }, anchorAt, now, NEW_YORK)).toEqual(new Date("2026-12-08T15:00:00.000Z"));
    const earlier = new Date("2026-12-01T13:30:00.000Z"); // 8:30: 10:00 today is still 90 minutes away
    expect(nextRepeatAt({ anchorAt, everyWeeks: 1 }, anchorAt, earlier, NEW_YORK)).toEqual(new Date("2026-12-01T15:00:00.000Z"));
  });
});

describe("assertRepeatEveryWeeks", () => {
  it("allows 1, 2 and 4 weeks only", () => {
    for (const weeks of [1, 2, 4]) expect(() => assertRepeatEveryWeeks(weeks)).not.toThrow();
    for (const weeks of [0, 3, 8]) expect(() => assertRepeatEveryWeeks(weeks)).toThrow(ValidationError);
  });
});
