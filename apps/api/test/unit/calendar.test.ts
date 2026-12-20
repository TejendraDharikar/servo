import { describe, expect, it } from "vitest";
import { toICalendar } from "../../src/domain/calendar/icalendar.js";
import { bookingEvent, stayEvent } from "../../src/application/calendar/calendar-events.js";
import { HmacCalendarFeedLinks } from "../../src/infrastructure/email/hmac-calendar-feed-links.js";
import { HmacUnsubscribeLinks } from "../../src/infrastructure/email/hmac-unsubscribe-links.js";

const now = new Date("2026-12-19T08:00:00.000Z");
const unfold = (ics: string) => ics.replace(/\r\n /g, "");

describe("toICalendar", () => {
  it("writes a timed event in UTC with CRLF line ends", () => {
    const ics = toICalendar(
      [{ uid: "a@servo", summary: "Job", when: { start: new Date("2026-12-20T09:30:00Z"), end: new Date("2026-12-20T11:00:00Z") } }],
      { now },
    );
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics.split("\r\n").filter((l) => l.includes("\n"))).toEqual([]);
    expect(ics).toContain("\r\nUID:a@servo\r\nDTSTAMP:20261219T080000Z\r\n");
    expect(ics).toContain("\r\nDTSTART:20261220T093000Z\r\nDTEND:20261220T110000Z\r\n");
    expect(ics).not.toContain("X-WR-CALNAME");
  });

  it("writes whole days for all-day events", () => {
    const ics = toICalendar([{ uid: "s@servo", summary: "Stay", when: { firstDay: "2027-01-01", dayAfter: "2027-02-01" } }], { now });
    expect(ics).toContain("DTSTART;VALUE=DATE:20270101\r\nDTEND;VALUE=DATE:20270201\r\n");
  });

  it("escapes commas, semicolons, backslashes and line breaks in text", () => {
    const ics = toICalendar(
      [{ uid: "e@servo", summary: "Clean, tidy; done \\ ok", description: "Line one\nLine two", when: { firstDay: "2027-01-01", dayAfter: "2027-01-02" } }],
      { now },
    );
    expect(ics).toContain("SUMMARY:Clean\\, tidy\\; done \\\\ ok\r\n");
    expect(ics).toContain("DESCRIPTION:Line one\\nLine two\r\n");
  });

  it("folds long lines at 75 bytes without splitting a character", () => {
    const long = "Ünïcödé café ".repeat(20);
    const ics = toICalendar([{ uid: "f@servo", summary: long, when: { firstDay: "2027-01-01", dayAfter: "2027-01-02" } }], { now });
    for (const line of ics.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
    expect(unfold(ics)).toContain(`SUMMARY:${long}\r\n`);
  });

  it("names a subscribed calendar", () => {
    const ics = toICalendar([], { name: "Servo", now });
    expect(ics).toContain("X-WR-CALNAME:Servo\r\n");
    expect(ics).toContain("REFRESH-INTERVAL;VALUE=DURATION:PT1H\r\n");
    expect(ics).not.toContain("BEGIN:VEVENT");
  });
});

describe("calendar events", () => {
  const booking = {
    id: "b1",
    service: "Deep clean",
    scheduledAt: new Date("2026-12-20T09:30:00Z"),
    durationMinutes: 120,
    address: "12 Harbor Lane",
    providerName: "Pat",
    customerName: "Cam",
  };

  it("names a job by who the other side is, and ends it after its length", () => {
    const forCustomer = bookingEvent({ ...booking, as: "customer" }, "https://servo.test");
    const forPro = bookingEvent({ ...booking, as: "provider" }, "https://servo.test");
    expect(forCustomer.summary).toBe("Deep clean with Pat");
    expect(forPro.summary).toBe("Deep clean for Cam");
    expect(forCustomer.uid).toBe(forPro.uid);
    expect(forCustomer.url).toBe("https://servo.test/bookings/b1");
    expect(forCustomer.when).toEqual({ start: booking.scheduledAt, end: new Date("2026-12-20T11:30:00Z") });
  });

  it("covers a stay from move-in through move-out day", () => {
    const event = stayEvent(
      { id: "r1", room: "Sunny room", startDate: "2027-01-01", endDate: "2027-01-31", address: "4 Elm St", hostName: "Hana", renterName: "Ravi", as: "host" },
      "https://servo.test",
    );
    expect(event.when).toEqual({ firstDay: "2027-01-01", dayAfter: "2027-02-01" });
    expect(event.summary).toBe("Ravi staying: Sunny room");
    expect(event.url).toBe("https://servo.test/stays/r1");
  });
});

describe("HmacCalendarFeedLinks", () => {
  const links = new HmacCalendarFeedLinks("secret");

  it("reads back what it signed", () => {
    expect(links.read(links.token("user-1", 3))).toEqual({ userId: "user-1", version: 3 });
  });

  it("refuses changed, foreign and malformed tokens", () => {
    const token = links.token("user-1", 3);
    const [, signature] = token.split(".");
    const forged = `${Buffer.from("user-2.3").toString("base64url")}.${signature}`;
    expect(links.read(forged)).toBeNull();
    expect(new HmacCalendarFeedLinks("other").read(token)).toBeNull();
    expect(links.read("nonsense")).toBeNull();
    expect(links.read(`${token}.extra`)).toBeNull();
    expect(links.read("")).toBeNull();
  });

  it("can't be swapped for an unsubscribe link signed with the same secret", () => {
    const unsubscribe = new HmacUnsubscribeLinks("secret").token("user-1", "messages");
    expect(links.read(unsubscribe)).toBeNull();
  });
});
