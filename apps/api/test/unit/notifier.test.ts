import { describe, expect, it } from "vitest";
import { EmailNotifications, type BookingInfo } from "../../src/application/notifications/notifier.js";
import { formatJobTime } from "../../src/application/notifications/email-templates.js";
import type { EmailMessage, EmailSender } from "../../src/application/ports/email-sender.port.js";
import type { Recipient, RecipientDirectory } from "../../src/application/ports/recipient-directory.port.js";
import { HmacUnsubscribeLinks } from "../../src/infrastructure/email/hmac-unsubscribe-links.js";

const everything = { messages: true, reminders: true, reviews: true };
const people: Record<string, Recipient> = {
  "user-customer": { userId: "customer", name: "Cam Customer", email: "cam@example.com", emailPreferences: { ...everything } },
  "provider-1": { userId: "pat", name: "Pat Provider", email: "pat@example.com", emailPreferences: { ...everything } },
};
const links = new HmacUnsubscribeLinks("unit-test-secret");

const directory: RecipientDirectory = {
  user: async (id) => people[`user-${id}`] ?? null,
  provider: async (id) => people[`provider-${id}`] ?? null,
  host: async () => null,
};

const booking: BookingInfo = {
  id: "b1",
  scheduledAt: "2026-12-20T09:30:00.000Z",
  durationMinutes: 90,
  address: "12 Harbor Lane",
  price: 49.5,
  service: { id: "s1", name: "Window <washing>", imageUrl: null, category: { id: "c1", name: "Cleaning", slug: "cleaning" } },
  provider: { id: "1", name: "Pat Provider", avatarUrl: null, location: null },
  customer: { id: "customer", name: "Cam Customer", phone: null },
};

function setup(sender: EmailSender) {
  const errors: unknown[] = [];
  const notifications = new EmailNotifications(
    sender,
    directory,
    { appUrl: "https://servo.test", timeZone: "Asia/Kathmandu" },
    (error) => errors.push(error),
    links,
  );
  return { notifications, errors };
}

function memory() {
  const sent: EmailMessage[] = [];
  return { sent, sender: { send: async (m: EmailMessage) => void sent.push(m) } };
}

describe("EmailNotifications", () => {
  it("emails the pro about a request, with escaped HTML and a link", async () => {
    const { sent, sender } = memory();
    const { notifications } = setup(sender);
    notifications.bookingRequested(booking);
    await notifications.idle();
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe("pat@example.com");
    expect(sent[0].html).toContain("Window &lt;washing&gt;");
    expect(sent[0].html).not.toContain("<washing>");
    expect(sent[0].text).toContain("https://servo.test/bookings/b1");
  });

  it("emails the pro about a new review and the customer about a reply, escaping what they wrote", async () => {
    const { sent, sender } = memory();
    const { notifications } = setup(sender);
    notifications.reviewPosted(booking, { rating: 4, comment: "Great <b>work</b>" });
    notifications.reviewPosted(booking, { rating: 5, comment: null });
    notifications.reviewReplied(booking, "Thanks <3");
    await notifications.idle();

    expect(sent.map((m) => m.to)).toEqual(["pat@example.com", "pat@example.com", "cam@example.com"]);
    expect(sent[0].text).toContain("4 out of 5 stars");
    expect(sent[0].html).toContain("Great &lt;b&gt;work&lt;/b&gt;");
    expect(sent[0].html).not.toContain("<b>work</b>");
    expect(sent[0].text).toContain("https://servo.test/bookings/b1#review");
    expect(sent[1].text).not.toContain('""');
    expect(sent[2].subject).toBe("Pat Provider replied to your review");
    expect(sent[2].html).toContain("Thanks &lt;3");
  });

  it("attaches the job as a calendar file when the pro accepts", async () => {
    const { sent, sender } = memory();
    const { notifications } = setup(sender);
    notifications.bookingChanged(booking, "accept", "provider");
    await notifications.idle();
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe("cam@example.com");
    const [file] = sent[0].attachments ?? [];
    expect(file.filename).toBe("servo-booking.ics");
    expect(file.contentType).toContain("text/calendar");
    expect(file.content).toContain("DTSTART:20261220T093000Z");
    expect(file.content).toContain("DTEND:20261220T110000Z");
    expect(file.content).toContain("SUMMARY:Window <washing> with Pat Provider");
    expect(file.content).toContain("LOCATION:12 Harbor Lane");
    expect(sent[0].text).toContain("calendar file attached");
  });

  it("sends no calendar file with other booking emails", async () => {
    const { sent, sender } = memory();
    const { notifications } = setup(sender);
    notifications.bookingRequested(booking);
    notifications.bookingChanged(booking, "reject", "provider");
    await notifications.idle();
    expect(sent.every((m) => !m.attachments)).toBe(true);
  });

  it("emails whoever didn't cancel", async () => {
    const { sent, sender } = memory();
    const { notifications } = setup(sender);
    notifications.bookingChanged(booking, "cancel", "provider");
    notifications.bookingChanged(booking, "cancel", "customer");
    notifications.bookingChanged(booking, "start", "provider");
    await notifications.idle();
    expect(sent.map((m) => m.to).sort()).toEqual(["cam@example.com", "pat@example.com"]);
  });

  it("reports a failed send instead of throwing", async () => {
    const { notifications, errors } = setup({ send: async () => Promise.reject(new Error("provider down")) });
    expect(() => notifications.bookingRequested(booking)).not.toThrow();
    await notifications.idle();
    expect(errors).toHaveLength(1);
    expect((errors[0] as Error).message).toBe("provider down");
  });

  it("skips people it can't find", async () => {
    const { sent, sender } = memory();
    const { notifications, errors } = setup(sender);
    notifications.bookingRequested({ ...booking, provider: { ...booking.provider, id: "gone" } });
    await notifications.idle();
    expect(sent).toHaveLength(0);
    expect(errors).toHaveLength(0);
  });

  it("shows job times in the app's time zone", () => {
    expect(formatJobTime("2026-12-20T09:30:00.000Z", "Asia/Kathmandu")).toContain("3:15");
  });

  it("skips kinds of email people turned off, but never booking updates", async () => {
    const { sent, sender } = memory();
    const { notifications } = setup(sender);
    people["provider-1"].emailPreferences = { messages: false, reminders: false, reviews: false };
    try {
      notifications.reviewPosted(booking, { rating: 5, comment: null });
      notifications.jobReminder(booking);
      notifications.messageReceived({ providerId: "1" }, { from: "Cam Customer", about: "Window washing", path: "/bookings/b1", body: "Hi" });
      notifications.bookingRequested(booking);
      await notifications.idle();
    } finally {
      people["provider-1"].emailPreferences = { ...everything };
    }
    // Only the request to the pro, and the customer's own reminder.
    expect(sent.map((m) => [m.to, m.subject.split(":")[0]])).toEqual([
      ["cam@example.com", "Reminder"],
      ["pat@example.com", "New booking request"],
    ]);
  });

  it("puts a signed unsubscribe link in the footer and the headers of optional emails only", async () => {
    const { sent, sender } = memory();
    const { notifications } = setup(sender);
    notifications.reviewPosted(booking, { rating: 5, comment: null });
    notifications.bookingRequested(booking);
    await notifications.idle();
    const [review, request] = sent;

    const token = /unsubscribe\?token=([^\s"&]+)/.exec(review.text)?.[1];
    expect(token && links.read(decodeURIComponent(token))).toEqual({ userId: "pat", topic: "reviews" });
    expect(review.text).toContain("You're getting this because you get emails about reviews and replies on Servo.");
    expect(review.text).toContain("Email settings: https://servo.test/account#emails");
    expect(review.html).toContain(">Unsubscribe</a>");
    expect(review.headers).toEqual({
      "List-Unsubscribe": `<https://servo.test/unsubscribe/one-click?token=${token}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    });

    expect(request.headers).toBeUndefined();
    expect(request.text).not.toContain("Unsubscribe");
  });
});
