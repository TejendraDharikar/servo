import { describe, expect, it } from "vitest";
import { reminderWindows } from "../../src/domain/reminders/reminder-rules.js";

const KTM = "Asia/Kathmandu"; // UTC+5:45

describe("reminderWindows", () => {
  it("reminds jobs starting between 1 and 24 hours from now", () => {
    const now = new Date("2026-12-19T06:00:00Z");
    expect(reminderWindows(now, KTM).jobs).toEqual({
      from: new Date("2026-12-19T07:00:00Z"),
      to: new Date("2026-12-20T06:00:00Z"),
    });
  });

  it("sends move-in reminders for tomorrow, in the app's time zone, from 9:00", () => {
    // 8:59 in Kathmandu on Dec 19: too early.
    expect(reminderWindows(new Date("2026-12-19T03:14:00Z"), KTM).moveIn).toBeNull();
    // 9:00 in Kathmandu on Dec 19: stays moving in on Dec 20, requested before Dec 19 began there.
    expect(reminderWindows(new Date("2026-12-19T03:15:00Z"), KTM).moveIn).toEqual({
      day: "2026-12-20",
      requestedBefore: new Date("2026-12-18T18:15:00Z"),
    });
    // 23:30 on Dec 31 there is still Dec 31, so tomorrow is next year.
    expect(reminderWindows(new Date("2026-12-31T17:45:00Z"), KTM).moveIn?.day).toBe("2027-01-01");
  });

  it("reminds about reviews for jobs and stays finished 3 to 7 days ago", () => {
    const now = new Date("2026-12-19T12:00:00Z");
    expect(reminderWindows(now, "UTC").reviews).toEqual({
      from: new Date("2026-12-12T12:00:00Z"),
      to: new Date("2026-12-16T12:00:00Z"),
    });
  });
});
