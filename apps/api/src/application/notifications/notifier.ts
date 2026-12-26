import {
  EMAIL_TOPIC_INFO,
  type BookingAction,
  type BookingDto,
  type BookingSide,
  type EmailTopic,
  type RentalAction,
} from "@servo/contracts";
import type { UnsubscribeLinks } from "../ports/email-preferences.port.js";
import type { EmailSender } from "../ports/email-sender.port.js";
import type { Recipient, RecipientDirectory } from "../ports/recipient-directory.port.js";
import type { RentalView } from "../ports/rental-query.port.js";
import { bookingEvent, stayEvent } from "../calendar/calendar-events.js";
import { toICalendar } from "../../domain/calendar/icalendar.js";
import {
  accountEmails,
  bookingEmails,
  messageEmails,
  moderationEmails,
  stayEmails,
  type BookingFacts,
  type Email,
  type EmailSettings,
  type MessageFacts,
  type StayFacts,
} from "./email-templates.js";

/** The parts of a booking that emails need. */
export type BookingInfo = Pick<
  BookingDto,
  "id" | "scheduledAt" | "durationMinutes" | "address" | "price" | "service" | "provider" | "customer"
> &
  Partial<Pick<BookingDto, "cancellation" | "cancelPolicy" | "noShow" | "repeat">>;

/** Why a repeat stopped by itself: the next time wasn't free, or the service is gone. */
export type RepeatEnding = { reason: "unavailable"; triedAt: string } | { reason: "service-gone" };

/**
 * Emails people about changes they need to act on or know about. Each call returns at once:
 * the email goes out in the background, and a failure is reported, never thrown, so a mail
 * outage can't break a booking.
 */
export interface Notifications {
  bookingRequested(booking: BookingInfo): void;
  bookingChanged(booking: BookingInfo, action: BookingAction, by: "customer" | "provider"): void;
  /** `by` asked for a new time; the other side decides. */
  bookingTimeProposed(booking: BookingInfo, change: { fromAt: string; toAt: string }, by: BookingSide): void;
  /**
   * The booking moved from `from`: the other side accepted the time `by` asked for ("accepted";
   * `confirmed` when that also confirmed a pending request), or the customer moved a request the
   * provider hadn't answered yet ("moved").
   */
  bookingTimeChanged(booking: BookingInfo & Pick<BookingDto, "status">, change: BookingTimeMove): void;
  /** The other side declined the time `by` asked for. */
  bookingTimeDeclined(booking: BookingInfo, toAt: string, by: BookingSide): void;
  /** A customer reviewed the job; the provider may want to reply. */
  reviewPosted(booking: BookingInfo, review: { rating: number; comment: string | null }): void;
  /** The provider replied to the customer's review for the first time. */
  reviewReplied(booking: BookingInfo, reply: string): void;
  stayRequested(stay: RentalView): void;
  stayChanged(stay: RentalView, action: RentalAction, by: "renter" | "host"): void;
  roomTakenDown(input: { hostUserId: string; title: string; reason: string }): void;
  hostingSuspended(input: { hostUserId: string; reason: string }): void;
  /** A "forgot password" link. Sent only to accounts that aren't deleted. */
  passwordReset(input: { userId: string; token: string; minutes: number }): void;
  /** A "confirm your email" link, at sign-up or when asked for again. */
  emailConfirmation(input: { userId: string; token: string; hours: number }): void;
  /** A new message on a booking or stay, for the other person. */
  messageReceived(to: MessageRecipient, message: MessageFacts): void;
  /** The day before an accepted job, to the customer and the pro. */
  jobReminder(booking: BookingInfo): void;
  /** The day before move-in, to the renter and the host. */
  moveInReminder(stay: RentalView): void;
  /** A few days after a job, to a customer who hasn't reviewed it. */
  jobReviewNudge(booking: BookingInfo): void;
  /** The side a no-show report was about disputed it; to the side that reported it. */
  noShowDisputed(booking: BookingInfo, by: BookingSide): void;
  /** A day after an accepted job that was never started, to the provider; `reportUntil` is when no-show reports close. */
  noShowNudge(booking: BookingInfo, reportUntil: Date): void;
  /** A few days after a stay ended, to the sides that haven't reviewed it; `deadline` is when reviews close. */
  stayReviewNudge(stay: RentalView, to: { renter: boolean; host: boolean }, deadline: Date): void;
  /** The next job of a repeat was requested; to the customer (the pro gets bookingRequested). */
  repeatBooked(booking: BookingInfo): void;
  /** A repeat stopped by itself, after `booking`; to the customer. */
  repeatEnded(booking: BookingInfo, why: RepeatEnding): void;
  /** `by` stopped repeating; to the other side. */
  repeatStopped(booking: BookingInfo, by: BookingSide): void;
}

export interface BookingTimeMove {
  from: string;
  by: BookingSide;
  how: "accepted" | "moved";
  confirmed?: boolean;
}

/** Who gets a message email: a user, or the person behind a pro or host profile. */
export type MessageRecipient = { userId: string } | { providerId: string } | { hostId: string };

/** For tests and scripts that don't care about email. */
export const noNotifications: Notifications = {
  bookingRequested: () => {},
  bookingChanged: () => {},
  bookingTimeProposed: () => {},
  bookingTimeChanged: () => {},
  bookingTimeDeclined: () => {},
  reviewPosted: () => {},
  reviewReplied: () => {},
  stayRequested: () => {},
  stayChanged: () => {},
  roomTakenDown: () => {},
  hostingSuspended: () => {},
  passwordReset: () => {},
  emailConfirmation: () => {},
  messageReceived: () => {},
  jobReminder: () => {},
  moveInReminder: () => {},
  jobReviewNudge: () => {},
  noShowDisputed: () => {},
  noShowNudge: () => {},
  stayReviewNudge: () => {},
  repeatBooked: () => {},
  repeatEnded: () => {},
  repeatStopped: () => {},
};

/** The booking form for the same service, filled in from `booking`. */
export const bookAgainPath = (booking: Pick<BookingInfo, "id" | "service">) =>
  `/services/${booking.service.id}/book?again=${booking.id}`;

const bookingFacts = (b: BookingInfo): BookingFacts => ({
  id: b.id,
  service: b.service.name,
  scheduledAt: b.scheduledAt,
  address: b.address,
  price: b.price,
  customerName: b.customer.name,
  providerName: b.provider.name,
});

/** The accepted job or stay as a calendar file, so the email can add it to the customer's or renter's calendar. */
function withCalendarFile(email: Email, filename: string, ics: string): Email {
  return { ...email, attachments: [{ filename, content: ics, contentType: "text/calendar; charset=utf-8; method=PUBLISH" }] };
}

/** The job as a calendar file for the customer; the same event id as their feed, so calendars update it. */
function customerCalendarFile(booking: BookingInfo, appUrl: string): string {
  const event = bookingEvent(
    {
      id: booking.id,
      service: booking.service.name,
      scheduledAt: new Date(booking.scheduledAt),
      durationMinutes: booking.durationMinutes,
      address: booking.address,
      providerName: booking.provider.name,
      customerName: booking.customer.name,
      as: "customer",
    },
    appUrl,
  );
  return toICalendar([event]);
}

const stayFacts = (r: RentalView): StayFacts => ({
  id: r.id,
  room: r.listing.title,
  startDate: r.startDate,
  endDate: r.endDate,
  total: r.total,
  hostName: r.host.name,
  renterName: r.renter.name,
});

export class EmailNotifications implements Notifications {
  private readonly pending = new Set<Promise<void>>();

  constructor(
    private readonly sender: EmailSender,
    private readonly directory: RecipientDirectory,
    private readonly settings: EmailSettings,
    private readonly onError: (error: unknown, context: { subject: string }) => void,
    private readonly unsubscribeLinks: UnsubscribeLinks,
  ) {}

  /** Resolves once every email started so far has been sent or has failed. */
  async idle(): Promise<void> {
    while (this.pending.size > 0) await Promise.allSettled([...this.pending]);
  }

  private withUnsubscribe(recipient: Recipient, topic: EmailTopic): EmailSettings {
    const token = encodeURIComponent(this.unsubscribeLinks.token(recipient.userId, topic));
    return {
      ...this.settings,
      unsubscribe: {
        what: EMAIL_TOPIC_INFO[topic].label.toLowerCase(),
        url: `${this.settings.appUrl}/unsubscribe?token=${token}`,
        oneClickUrl: `${this.settings.appUrl}/unsubscribe/one-click?token=${token}`,
      },
    };
  }

  /**
   * Sends one email in the background. `topic` marks the kinds people can turn off: those are
   * skipped for people who did, and carry an unsubscribe link (in the footer and as headers).
   */
  private dispatch(
    find: () => Promise<Recipient | null>,
    build: (recipient: Recipient, settings: EmailSettings) => Email,
    topic?: EmailTopic,
  ): void {
    let subject = "";
    const job = (async () => {
      const recipient = await find();
      if (!recipient) return;
      if (topic && !recipient.emailPreferences[topic]) return;
      const email = build(recipient, topic ? this.withUnsubscribe(recipient, topic) : this.settings);
      subject = email.subject;
      await this.sender.send({ to: recipient.email, ...email });
    })()
      .catch((error) => this.onError(error, { subject }))
      .finally(() => this.pending.delete(job));
    this.pending.add(job);
  }

  bookingRequested(booking: BookingInfo): void {
    const facts = bookingFacts(booking);
    this.dispatch(
      () => this.directory.provider(booking.provider.id),
      (to, s) => bookingEmails.requested(facts, to.name, s),
    );
  }

  bookingChanged(booking: BookingInfo, action: BookingAction, by: "customer" | "provider"): void {
    const facts = bookingFacts(booking);
    const customer = () => this.directory.user(booking.customer.id);
    const provider = () => this.directory.provider(booking.provider.id);
    switch (action) {
      case "accept":
        return this.dispatch(customer, (to, s) =>
          withCalendarFile(bookingEmails.accepted(facts, to.name, s), "servo-booking.ics", customerCalendarFile(booking, s.appUrl)),
        );
      case "reject":
        return this.dispatch(customer, (to, s) => bookingEmails.rejected(facts, to.name, s));
      case "complete":
        return this.dispatch(customer, (to, s) => bookingEmails.completed(facts, to.name, s));
      case "cancel": {
        const details = {
          reason: booking.cancellation?.reason ?? null,
          lateHours: booking.cancellation?.late ? (booking.cancelPolicy?.windowHours ?? null) : null,
        };
        return by === "customer"
          ? this.dispatch(provider, (to, s) => bookingEmails.cancelled(facts, to.name, facts.customerName, s, details))
          : this.dispatch(customer, (to, s) => bookingEmails.cancelled(facts, to.name, facts.providerName, s, details));
      }
      case "no-show": {
        const report = {
          note: booking.noShow?.note ?? null,
          disputeUntil: booking.noShow?.disputeClosesAt ?? booking.scheduledAt,
        };
        return by === "customer"
          ? this.dispatch(provider, (to, s) => bookingEmails.noShowReported(facts, to.name, facts.customerName, report, s))
          : this.dispatch(customer, (to, s) => bookingEmails.noShowReported(facts, to.name, facts.providerName, report, s));
      }
      case "start":
        return; // they're together when it starts
    }
  }

  noShowDisputed(booking: BookingInfo, by: BookingSide): void {
    const facts = bookingFacts(booking);
    const note = booking.noShow?.disputeNote ?? "";
    if (by === "customer") {
      this.dispatch(
        () => this.directory.provider(booking.provider.id),
        (to, s) => bookingEmails.noShowDisputed(facts, to.name, facts.customerName, note, s),
      );
    } else {
      this.dispatch(
        () => this.directory.user(booking.customer.id),
        (to, s) => bookingEmails.noShowDisputed(facts, to.name, facts.providerName, note, s),
      );
    }
  }

  noShowNudge(booking: BookingInfo, reportUntil: Date): void {
    const facts = bookingFacts(booking);
    this.dispatch(
      () => this.directory.provider(booking.provider.id),
      (to, s) => bookingEmails.noShowNudge(facts, to.name, reportUntil.toISOString(), s),
      "reminders",
    );
  }

  bookingTimeProposed(booking: BookingInfo, change: { fromAt: string; toAt: string }, by: BookingSide): void {
    const facts = bookingFacts(booking);
    if (by === "customer") {
      this.dispatch(
        () => this.directory.provider(booking.provider.id),
        (to, s) => bookingEmails.timeProposed(facts, change, facts.customerName, to.name, s),
      );
    } else {
      this.dispatch(
        () => this.directory.user(booking.customer.id),
        (to, s) => bookingEmails.timeProposed(facts, change, facts.providerName, to.name, s),
      );
    }
  }

  bookingTimeChanged(booking: BookingInfo & Pick<BookingDto, "status">, { from, by, how, confirmed = false }: BookingTimeMove): void {
    const facts = bookingFacts(booking);
    if (how === "moved") {
      this.dispatch(
        () => this.directory.provider(booking.provider.id),
        (to, s) => bookingEmails.timeMoved(facts, from, to.name, s),
      );
      return;
    }
    if (by === "customer") {
      // The provider accepted: the customer gets the job's new time for their calendar.
      const calendarFile = booking.status === "ACCEPTED";
      this.dispatch(
        () => this.directory.user(booking.customer.id),
        (to, s) => {
          const email = bookingEmails.timeAccepted(facts, from, facts.providerName, to.name, s, { confirmed: false, calendarFile });
          return calendarFile ? withCalendarFile(email, "servo-booking.ics", customerCalendarFile(booking, s.appUrl)) : email;
        },
      );
    } else {
      // The customer accepted the time the provider offered; for a request, that confirmed it.
      this.dispatch(
        () => this.directory.provider(booking.provider.id),
        (to, s) =>
          bookingEmails.timeAccepted(facts, from, facts.customerName, to.name, s, { confirmed, calendarFile: false }),
      );
    }
  }

  bookingTimeDeclined(booking: BookingInfo, toAt: string, by: BookingSide): void {
    const facts = bookingFacts(booking);
    if (by === "customer") {
      this.dispatch(
        () => this.directory.user(booking.customer.id),
        (to, s) => bookingEmails.timeDeclined(facts, toAt, facts.providerName, to.name, s),
      );
    } else {
      this.dispatch(
        () => this.directory.provider(booking.provider.id),
        (to, s) => bookingEmails.timeDeclined(facts, toAt, facts.customerName, to.name, s),
      );
    }
  }

  reviewPosted(booking: BookingInfo, review: { rating: number; comment: string | null }): void {
    const facts = bookingFacts(booking);
    this.dispatch(
      () => this.directory.provider(booking.provider.id),
      (to, s) => bookingEmails.reviewed(facts, review, to.name, s),
      "reviews",
    );
  }

  reviewReplied(booking: BookingInfo, reply: string): void {
    const facts = bookingFacts(booking);
    this.dispatch(
      () => this.directory.user(booking.customer.id),
      (to, s) => bookingEmails.replied(facts, reply, to.name, s),
      "reviews",
    );
  }

  stayRequested(stay: RentalView): void {
    const facts = stayFacts(stay);
    this.dispatch(
      () => this.directory.host(stay.host.id),
      (to, s) => stayEmails.requested(facts, to.name, stay.message, s),
    );
  }

  stayChanged(stay: RentalView, action: RentalAction, by: "renter" | "host"): void {
    const facts = stayFacts(stay);
    const renter = () => this.directory.user(stay.renter.id);
    const host = () => this.directory.host(stay.host.id);
    switch (action) {
      case "accept":
        return this.dispatch(renter, (to, s) => {
          const event = stayEvent(
            {
              id: stay.id,
              room: stay.listing.title,
              startDate: stay.startDate,
              endDate: stay.endDate,
              address: stay.address,
              hostName: stay.host.name,
              renterName: stay.renter.name,
              as: "renter",
            },
            s.appUrl,
          );
          return withCalendarFile(stayEmails.accepted(facts, to.name, s), "servo-stay.ics", toICalendar([event]));
        });
      case "decline":
        return this.dispatch(renter, (to, s) => stayEmails.declined(facts, to.name, s));
      case "end":
        return this.dispatch(renter, (to, s) => stayEmails.ended(facts, to.name, s));
      case "cancel":
        return by === "renter"
          ? this.dispatch(host, (to, s) => stayEmails.cancelled(facts, to.name, facts.renterName, s))
          : this.dispatch(renter, (to, s) => stayEmails.cancelled(facts, to.name, facts.hostName, s));
      case "start":
        return; // the host does this when the renter moves in
    }
  }

  roomTakenDown({ hostUserId, title, reason }: { hostUserId: string; title: string; reason: string }): void {
    this.dispatch(
      () => this.directory.user(hostUserId),
      (to, s) => moderationEmails.roomTakenDown({ title }, reason, to.name, s),
    );
  }

  hostingSuspended({ hostUserId, reason }: { hostUserId: string; reason: string }): void {
    this.dispatch(
      () => this.directory.user(hostUserId),
      (to, s) => moderationEmails.hostingSuspended(reason, to.name, s),
    );
  }

  passwordReset({ userId, token, minutes }: { userId: string; token: string; minutes: number }): void {
    this.dispatch(
      () => this.directory.user(userId),
      (to, s) => accountEmails.passwordReset(token, minutes, to.name, s),
    );
  }

  emailConfirmation({ userId, token, hours }: { userId: string; token: string; hours: number }): void {
    this.dispatch(
      () => this.directory.user(userId),
      (to, s) => accountEmails.confirmEmail(token, hours, to.name, s),
    );
  }

  messageReceived(to: MessageRecipient, message: MessageFacts): void {
    const find =
      "userId" in to
        ? () => this.directory.user(to.userId)
        : "providerId" in to
          ? () => this.directory.provider(to.providerId)
          : () => this.directory.host(to.hostId);
    this.dispatch(find, (recipient, s) => messageEmails.received(message, recipient.name, s), "messages");
  }

  jobReminder(booking: BookingInfo): void {
    const facts = bookingFacts(booking);
    this.dispatch(
      () => this.directory.user(booking.customer.id),
      (to, s) => bookingEmails.reminderForCustomer(facts, to.name, s),
      "reminders",
    );
    this.dispatch(
      () => this.directory.provider(booking.provider.id),
      (to, s) => bookingEmails.reminderForProvider(facts, to.name, s),
      "reminders",
    );
  }

  moveInReminder(stay: RentalView): void {
    const facts = stayFacts(stay);
    this.dispatch(
      () => this.directory.user(stay.renter.id),
      (to, s) => stayEmails.moveInForRenter(facts, to.name, s),
      "reminders",
    );
    this.dispatch(
      () => this.directory.host(stay.host.id),
      (to, s) => stayEmails.moveInForHost(facts, to.name, s),
      "reminders",
    );
  }

  jobReviewNudge(booking: BookingInfo): void {
    const facts = bookingFacts(booking);
    this.dispatch(
      () => this.directory.user(booking.customer.id),
      (to, s) => bookingEmails.reviewNudge(facts, to.name, s),
      "reminders",
    );
  }

  repeatBooked(booking: BookingInfo): void {
    const facts = bookingFacts(booking);
    this.dispatch(
      () => this.directory.user(booking.customer.id),
      (to, s) => bookingEmails.repeatBooked(facts, booking.repeat?.everyWeeks ?? 1, to.name, s),
    );
  }

  repeatEnded(booking: BookingInfo, why: RepeatEnding): void {
    const facts = bookingFacts(booking);
    this.dispatch(
      () => this.directory.user(booking.customer.id),
      (to, s) =>
        bookingEmails.repeatEnded(
          facts,
          why.reason === "unavailable" ? { ...why, bookAgainPath: bookAgainPath(booking) } : why,
          to.name,
          s,
        ),
    );
  }

  repeatStopped(booking: BookingInfo, by: BookingSide): void {
    const facts = bookingFacts(booking);
    if (by === "customer") {
      this.dispatch(
        () => this.directory.provider(booking.provider.id),
        (to, s) => bookingEmails.repeatStopped(facts, facts.customerName, to.name, s),
      );
    } else {
      this.dispatch(
        () => this.directory.user(booking.customer.id),
        (to, s) => bookingEmails.repeatStopped(facts, facts.providerName, to.name, s),
      );
    }
  }

  stayReviewNudge(stay: RentalView, to: { renter: boolean; host: boolean }, deadline: Date): void {
    const facts = stayFacts(stay);
    if (to.renter) {
      this.dispatch(
        () => this.directory.user(stay.renter.id),
        (r, s) => stayEmails.reviewNudge(facts, facts.hostName, deadline, r.name, s),
        "reminders",
      );
    }
    if (to.host) {
      this.dispatch(
        () => this.directory.host(stay.host.id),
        (h, s) => stayEmails.reviewNudge(facts, facts.renterName, deadline, h.name, s),
        "reminders",
      );
    }
  }
}
