import { describe, expect, it } from "vitest";
import { EmailNotifications, type BookingInfo } from "../../src/application/notifications/notifier.js";
import { formatJobTime } from "../../src/application/notifications/email-templates.js";
import type { EmailMessage, EmailSender } from "../../src/application/ports/email-sender.port.js";
import type { Recipient, RecipientDirectory } from "../../src/application/ports/recipient-directory.port.js";

const people: Record<string, Recipient> = {
  "user-customer": { name: "Cam Customer", email: "cam@example.com" },
  "provider-1": { name: "Pat Provider", email: "pat@example.com" },
};

const directory: RecipientDirectory = {
  user: async (id) => people[`user-${id}`] ?? null,
  provider: async (id) => people[`provider-${id}`] ?? null,
  host: async () => null,
};

const booking: BookingInfo = {
  id: "b1",
  scheduledAt: "2026-12-20T09:30:00.000Z",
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
});
