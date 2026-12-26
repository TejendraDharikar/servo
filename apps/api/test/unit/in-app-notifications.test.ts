import { describe, expect, it } from "vitest";
import { InAppNotifications, allOf } from "../../src/application/notifications/in-app-notifications.js";
import { noNotifications, type BookingInfo, type Notifications } from "../../src/application/notifications/notifier.js";
import type { NewNotification, NotificationRepository } from "../../src/application/ports/notification-repository.port.js";
import type { Recipient, RecipientDirectory } from "../../src/application/ports/recipient-directory.port.js";
import type { RentalView } from "../../src/application/ports/rental-query.port.js";

const everything = { messages: false, reminders: false, reviews: false };
const person = (userId: string, name: string): Recipient => ({ userId, name, email: `${userId}@example.com`, emailPreferences: everything });
const people: Record<string, Recipient> = {
  "user-customer": person("customer", "Cam Customer"),
  "provider-1": person("pat", "Pat Provider"),
  "user-renter": person("renter", "Rae Renter"),
  "host-h1": person("hal", "Hal Host"),
};

const directory: RecipientDirectory = {
  user: async (id) => people[`user-${id}`] ?? null,
  provider: async (id) => people[`provider-${id}`] ?? null,
  host: async (id) => people[`host-${id}`] ?? null,
};

const booking: BookingInfo = {
  id: "b1",
  scheduledAt: "2026-12-20T09:30:00.000Z",
  durationMinutes: 90,
  address: "12 Harbor Lane",
  price: 49.5,
  service: { id: "s1", name: "Window washing", imageUrl: null, category: { id: "c1", name: "Cleaning", slug: "cleaning" } },
  provider: { id: "1", name: "Pat Provider", avatarUrl: null, location: null },
  customer: { id: "customer", name: "Cam Customer", phone: null },
};

const stay = {
  id: "r1",
  startDate: "2027-01-04",
  endDate: "2027-03-31",
  listing: { title: "Sunny room near the park" },
  host: { id: "h1", userId: "hal", name: "Hal Host", phone: null },
  renter: { id: "renter", name: "Rae Renter", phone: null },
} as unknown as RentalView;

function setup() {
  const saved: NewNotification[] = [];
  const errors: unknown[] = [];
  const repository = { add: async (n: NewNotification) => void saved.push(n) } as NotificationRepository;
  const bell = new InAppNotifications(directory, repository, { timeZone: "UTC" }, (error) => errors.push(error));
  return { bell, saved, errors };
}

describe("InAppNotifications", () => {
  it("tells the other side of a booking, with their name, the service and the time", async () => {
    const { bell, saved } = setup();
    bell.bookingRequested(booking);
    bell.bookingChanged(booking, "accept", "provider");
    bell.bookingChanged({ ...booking, cancellation: { reason: "Flight moved", late: true } } as BookingInfo, "cancel", "customer");
    await bell.idle();

    expect(saved).toEqual([
      {
        userId: "pat",
        kind: "BOOKING",
        title: "New booking request",
        body: "Cam Customer · Window washing · Sun, Dec 20 at 9:30 AM",
        link: "/bookings/b1",
        bookingId: "b1",
      },
      expect.objectContaining({ userId: "customer", title: "Booking accepted", body: "Pat Provider · Window washing · Sun, Dec 20 at 9:30 AM" }),
      expect.objectContaining({
        userId: "pat",
        title: "Booking cancelled late",
        body: "Cam Customer · Window washing · Sun, Dec 20 at 9:30 AM · “Flight moved”",
      }),
    ]);
  });

  it("tells whoever asked for a new time how it went, and links reviews to the review", async () => {
    const { bell, saved } = setup();
    bell.bookingTimeProposed(booking, { fromAt: booking.scheduledAt, toAt: "2026-12-21T14:00:00.000Z" }, "customer");
    bell.bookingTimeChanged({ ...booking, status: "ACCEPTED" }, { from: "2026-12-19T09:30:00.000Z", by: "customer", how: "accepted" });
    bell.bookingTimeDeclined(booking, "2026-12-21T14:00:00.000Z", "provider");
    bell.reviewPosted(booking, { rating: 4, comment: null });
    (bell as Notifications).reviewReplied(booking, "Thanks!"); // as the app calls it
    await bell.idle();

    expect(saved.map((n) => [n.userId, n.title, n.link])).toEqual([
      ["pat", "New time asked for", "/bookings/b1"],
      ["customer", "New time accepted", "/bookings/b1"],
      ["pat", "New time declined", "/bookings/b1"],
      ["pat", "New 4-star review", "/bookings/b1#review"],
      ["customer", "Reply to your review", "/bookings/b1#review"],
    ]);
    expect(saved[0].body).toBe("Cam Customer asked to move it to Mon, Dec 21 at 2:00 PM · Window washing");
    expect(saved[2].body).toBe("Cam Customer kept Sun, Dec 20 at 9:30 AM, not Mon, Dec 21 at 2:00 PM · Window washing");
  });

  it("covers stays, reminders and moderation, and cuts long reasons", async () => {
    const { bell, saved } = setup();
    bell.stayRequested(stay);
    bell.stayChanged(stay, "cancel", "host");
    bell.jobReminder(booking);
    bell.roomTakenDown({ hostUserId: "renter", title: "Sunny room", reason: "x".repeat(300) });
    await bell.idle();

    expect(saved.map((n) => [n.userId, n.kind, n.title])).toEqual([
      ["hal", "STAY", "New stay request"],
      ["renter", "STAY", "Stay cancelled"],
      ["customer", "REMINDER", "Your job is tomorrow"],
      ["pat", "REMINDER", "You have a job tomorrow"],
      ["renter", "ACCOUNT", "Room taken down"],
    ]);
    expect(saved[0]).toMatchObject({ body: "Rae Renter · Sunny room near the park · Jan 4, 2027 to Mar 31, 2027", link: "/stays/r1", rentalId: "r1" });
    expect(saved[4].body).toHaveLength("Sunny room · ".length + 200);
    expect(saved[4].body?.endsWith("…")).toBe(true);
  });

  it("tells the customer about repeats, and the other side when one is stopped", async () => {
    const { bell, saved } = setup();
    const repeating = { ...booking, repeat: { everyWeeks: 2 as const, active: true, endReason: null, endedAt: null } };
    bell.repeatBooked(repeating);
    bell.repeatEnded(repeating, { reason: "unavailable", triedAt: "2027-01-03T09:30:00.000Z" });
    bell.repeatStopped(repeating, "provider");
    await bell.idle();

    expect(saved.map((n) => [n.userId, n.title, n.link])).toEqual([
      ["customer", "Next repeat requested", "/bookings/b1"],
      ["customer", "Stopped repeating: pick a time", "/services/s1/book?again=b1"],
      ["customer", "Stopped repeating", "/bookings/b1"],
    ]);
    expect(saved[0].body).toBe("Pat Provider still needs to accept it · Window washing · Sun, Dec 20 at 9:30 AM · repeats every 2 weeks");
    expect(saved[1].body).toBe("Sun, Jan 3 at 9:30 AM isn't free for Pat Provider · Window washing");
    expect(saved[2].body).toBe("Pat Provider stopped it · Window washing");
  });

  it("leaves out email-only kinds, events with no one to tell, and deleted accounts", async () => {
    const { bell, saved } = setup();
    bell.passwordReset();
    bell.emailConfirmation();
    bell.messageReceived();
    bell.bookingChanged(booking, "start", "provider");
    bell.bookingRequested({ ...booking, provider: { ...booking.provider, id: "gone" } });
    await bell.idle();
    expect(saved).toEqual([]);
  });

  it("reports a failed save instead of throwing", async () => {
    const errors: unknown[] = [];
    const repository = { add: async () => Promise.reject(new Error("db down")) } as unknown as NotificationRepository;
    const bell = new InAppNotifications(directory, repository, { timeZone: "UTC" }, (error) => errors.push(error));
    expect(() => bell.bookingRequested(booking)).not.toThrow();
    await bell.idle();
    expect(errors).toEqual([new Error("db down")]);
  });
});

describe("allOf", () => {
  it("sends each notification to every target, even when one throws", () => {
    const calls: string[] = [];
    const errors: unknown[] = [];
    const throwing: Notifications = {
      ...noNotifications,
      bookingRequested: () => {
        throw new Error("boom");
      },
    };
    const recording: Notifications = {
      ...noNotifications,
      bookingRequested: (b) => void calls.push(b.id),
      jobReminder: (b) => void calls.push(`reminder ${b.id}`),
    };
    const both = allOf([throwing, recording], (error) => errors.push(error));
    both.bookingRequested(booking);
    both.jobReminder(booking);
    expect(calls).toEqual(["b1", "reminder b1"]);
    expect(errors).toEqual([new Error("boom")]);
    expect(Object.keys(both).sort()).toEqual(Object.keys(noNotifications).sort());
  });
});
