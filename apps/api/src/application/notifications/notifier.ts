import type { BookingAction, BookingDto, RentalAction } from "@servo/contracts";
import type { EmailSender } from "../ports/email-sender.port.js";
import type { Recipient, RecipientDirectory } from "../ports/recipient-directory.port.js";
import type { RentalView } from "../ports/rental-query.port.js";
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
export type BookingInfo = Pick<BookingDto, "id" | "scheduledAt" | "address" | "price" | "service" | "provider" | "customer">;

/**
 * Emails people about changes they need to act on or know about. Each call returns at once:
 * the email goes out in the background, and a failure is reported, never thrown, so a mail
 * outage can't break a booking.
 */
export interface Notifications {
  bookingRequested(booking: BookingInfo): void;
  bookingChanged(booking: BookingInfo, action: BookingAction, by: "customer" | "provider"): void;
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
  /** A few days after a stay ended, to the sides that haven't reviewed it; `deadline` is when reviews close. */
  stayReviewNudge(stay: RentalView, to: { renter: boolean; host: boolean }, deadline: Date): void;
}

/** Who gets a message email: a user, or the person behind a pro or host profile. */
export type MessageRecipient = { userId: string } | { providerId: string } | { hostId: string };

/** For tests and scripts that don't care about email. */
export const noNotifications: Notifications = {
  bookingRequested: () => {},
  bookingChanged: () => {},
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
  stayReviewNudge: () => {},
};

const bookingFacts = (b: BookingInfo): BookingFacts => ({
  id: b.id,
  service: b.service.name,
  scheduledAt: b.scheduledAt,
  address: b.address,
  price: b.price,
  customerName: b.customer.name,
  providerName: b.provider.name,
});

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
  ) {}

  /** Resolves once every email started so far has been sent or has failed. */
  async idle(): Promise<void> {
    while (this.pending.size > 0) await Promise.allSettled([...this.pending]);
  }

  private dispatch(find: () => Promise<Recipient | null>, build: (recipient: Recipient) => Email): void {
    let subject = "";
    const job = (async () => {
      const recipient = await find();
      if (!recipient) return;
      const email = build(recipient);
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
      (to) => bookingEmails.requested(facts, to.name, this.settings),
    );
  }

  bookingChanged(booking: BookingInfo, action: BookingAction, by: "customer" | "provider"): void {
    const facts = bookingFacts(booking);
    const customer = () => this.directory.user(booking.customer.id);
    const provider = () => this.directory.provider(booking.provider.id);
    switch (action) {
      case "accept":
        return this.dispatch(customer, (to) => bookingEmails.accepted(facts, to.name, this.settings));
      case "reject":
        return this.dispatch(customer, (to) => bookingEmails.rejected(facts, to.name, this.settings));
      case "complete":
        return this.dispatch(customer, (to) => bookingEmails.completed(facts, to.name, this.settings));
      case "cancel":
        return by === "customer"
          ? this.dispatch(provider, (to) => bookingEmails.cancelled(facts, to.name, facts.customerName, this.settings))
          : this.dispatch(customer, (to) => bookingEmails.cancelled(facts, to.name, facts.providerName, this.settings));
      case "start":
        return; // they're together when it starts
    }
  }

  reviewPosted(booking: BookingInfo, review: { rating: number; comment: string | null }): void {
    const facts = bookingFacts(booking);
    this.dispatch(
      () => this.directory.provider(booking.provider.id),
      (to) => bookingEmails.reviewed(facts, review, to.name, this.settings),
    );
  }

  reviewReplied(booking: BookingInfo, reply: string): void {
    const facts = bookingFacts(booking);
    this.dispatch(
      () => this.directory.user(booking.customer.id),
      (to) => bookingEmails.replied(facts, reply, to.name, this.settings),
    );
  }

  stayRequested(stay: RentalView): void {
    const facts = stayFacts(stay);
    this.dispatch(
      () => this.directory.host(stay.host.id),
      (to) => stayEmails.requested(facts, to.name, stay.message, this.settings),
    );
  }

  stayChanged(stay: RentalView, action: RentalAction, by: "renter" | "host"): void {
    const facts = stayFacts(stay);
    const renter = () => this.directory.user(stay.renter.id);
    const host = () => this.directory.host(stay.host.id);
    switch (action) {
      case "accept":
        return this.dispatch(renter, (to) => stayEmails.accepted(facts, to.name, this.settings));
      case "decline":
        return this.dispatch(renter, (to) => stayEmails.declined(facts, to.name, this.settings));
      case "end":
        return this.dispatch(renter, (to) => stayEmails.ended(facts, to.name, this.settings));
      case "cancel":
        return by === "renter"
          ? this.dispatch(host, (to) => stayEmails.cancelled(facts, to.name, facts.renterName, this.settings))
          : this.dispatch(renter, (to) => stayEmails.cancelled(facts, to.name, facts.hostName, this.settings));
      case "start":
        return; // the host does this when the renter moves in
    }
  }

  roomTakenDown({ hostUserId, title, reason }: { hostUserId: string; title: string; reason: string }): void {
    this.dispatch(
      () => this.directory.user(hostUserId),
      (to) => moderationEmails.roomTakenDown({ title }, reason, to.name, this.settings),
    );
  }

  hostingSuspended({ hostUserId, reason }: { hostUserId: string; reason: string }): void {
    this.dispatch(
      () => this.directory.user(hostUserId),
      (to) => moderationEmails.hostingSuspended(reason, to.name, this.settings),
    );
  }

  passwordReset({ userId, token, minutes }: { userId: string; token: string; minutes: number }): void {
    this.dispatch(
      () => this.directory.user(userId),
      (to) => accountEmails.passwordReset(token, minutes, to.name, this.settings),
    );
  }

  emailConfirmation({ userId, token, hours }: { userId: string; token: string; hours: number }): void {
    this.dispatch(
      () => this.directory.user(userId),
      (to) => accountEmails.confirmEmail(token, hours, to.name, this.settings),
    );
  }

  messageReceived(to: MessageRecipient, message: MessageFacts): void {
    const find =
      "userId" in to
        ? () => this.directory.user(to.userId)
        : "providerId" in to
          ? () => this.directory.provider(to.providerId)
          : () => this.directory.host(to.hostId);
    this.dispatch(find, (recipient) => messageEmails.received(message, recipient.name, this.settings));
  }

  jobReminder(booking: BookingInfo): void {
    const facts = bookingFacts(booking);
    this.dispatch(
      () => this.directory.user(booking.customer.id),
      (to) => bookingEmails.reminderForCustomer(facts, to.name, this.settings),
    );
    this.dispatch(
      () => this.directory.provider(booking.provider.id),
      (to) => bookingEmails.reminderForProvider(facts, to.name, this.settings),
    );
  }

  moveInReminder(stay: RentalView): void {
    const facts = stayFacts(stay);
    this.dispatch(
      () => this.directory.user(stay.renter.id),
      (to) => stayEmails.moveInForRenter(facts, to.name, this.settings),
    );
    this.dispatch(
      () => this.directory.host(stay.host.id),
      (to) => stayEmails.moveInForHost(facts, to.name, this.settings),
    );
  }

  jobReviewNudge(booking: BookingInfo): void {
    const facts = bookingFacts(booking);
    this.dispatch(
      () => this.directory.user(booking.customer.id),
      (to) => bookingEmails.reviewNudge(facts, to.name, this.settings),
    );
  }

  stayReviewNudge(stay: RentalView, to: { renter: boolean; host: boolean }, deadline: Date): void {
    const facts = stayFacts(stay);
    if (to.renter) {
      this.dispatch(
        () => this.directory.user(stay.renter.id),
        (r) => stayEmails.reviewNudge(facts, facts.hostName, deadline, r.name, this.settings),
      );
    }
    if (to.host) {
      this.dispatch(
        () => this.directory.host(stay.host.id),
        (h) => stayEmails.reviewNudge(facts, facts.renterName, deadline, h.name, this.settings),
      );
    }
  }
}
