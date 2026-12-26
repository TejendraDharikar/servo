import type { BookingAction, BookingDto, BookingSide, NotificationKind, RentalAction } from "@servo/contracts";
import type { NotificationRepository } from "../ports/notification-repository.port.js";
import type { Recipient, RecipientDirectory } from "../ports/recipient-directory.port.js";
import type { RentalView } from "../ports/rental-query.port.js";
import { formatDay, formatJobTime } from "./email-templates.js";
import {
  bookAgainPath,
  noNotifications,
  type BookingInfo,
  type BookingTimeMove,
  type Notifications,
  type RepeatEnding,
} from "./notifier.js";
import { repeatLabel } from "./email-templates.js";

/** Longest free text (a reason) kept in a notification; the full text is a click away. */
const REASON_LENGTH = 200;

const clip = (text: string) => (text.length > REASON_LENGTH ? `${text.slice(0, REASON_LENGTH - 1).trimEnd()}…` : text);
const line = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(" · ");

interface Draft {
  kind: NotificationKind;
  title: string;
  body: string | null;
  link: string;
}

/**
 * Puts what happened in the bell of whoever it's for: the same events as most emails, whatever
 * their email settings. Not password resets and email confirmations (they only make sense by
 * email) or new messages (the header already counts those). Like emails, each call returns at
 * once and a failure is reported, never thrown. Deleted accounts get nothing.
 */
export class InAppNotifications implements Notifications {
  private readonly pending = new Set<Promise<void>>();

  constructor(
    private readonly directory: RecipientDirectory,
    private readonly notifications: NotificationRepository,
    private readonly settings: { timeZone: string },
    private readonly onError: (error: unknown, context: { title: string }) => void,
  ) {}

  /** Resolves once every notification started so far has been saved or has failed. */
  async idle(): Promise<void> {
    while (this.pending.size > 0) await Promise.allSettled([...this.pending]);
  }

  private when(iso: string): string {
    return formatJobTime(iso, this.settings.timeZone);
  }

  private add(
    find: () => Promise<Recipient | null>,
    draft: Draft,
    about: { bookingId?: string; rentalId?: string } = {},
  ): void {
    const job = (async () => {
      const recipient = await find();
      if (!recipient) return;
      await this.notifications.add({ userId: recipient.userId, ...draft, ...about });
    })()
      .catch((error) => this.onError(error, { title: draft.title }))
      .finally(() => this.pending.delete(job));
    this.pending.add(job);
  }

  // ---------- Bookings ----------

  private customer = (b: BookingInfo) => () => this.directory.user(b.customer.id);
  private provider = (b: BookingInfo) => () => this.directory.provider(b.provider.id);

  /** To the customer or the provider, about booking `b`; `other` is the other side's name. */
  private aboutBooking(b: BookingInfo, to: BookingSide, draft: Omit<Draft, "link" | "body"> & { body?: string; anchor?: string }) {
    const other = to === "customer" ? b.provider.name : b.customer.name;
    this.add(
      to === "customer" ? this.customer(b) : this.provider(b),
      {
        kind: draft.kind,
        title: draft.title,
        body: draft.body ?? line(other, b.service.name, this.when(b.scheduledAt)),
        link: `/bookings/${b.id}${draft.anchor ?? ""}`,
      },
      { bookingId: b.id },
    );
  }

  bookingRequested(booking: BookingInfo): void {
    this.aboutBooking(booking, "provider", { kind: "BOOKING", title: "New booking request" });
  }

  bookingChanged(booking: BookingInfo, action: BookingAction, by: BookingSide): void {
    const to: BookingSide = by === "customer" ? "provider" : "customer";
    const byName = by === "customer" ? booking.customer.name : booking.provider.name;
    switch (action) {
      case "accept":
        return this.aboutBooking(booking, "customer", { kind: "BOOKING", title: "Booking accepted" });
      case "reject":
        return this.aboutBooking(booking, "customer", { kind: "BOOKING", title: "Booking request declined" });
      case "complete":
        return this.aboutBooking(booking, "customer", {
          kind: "BOOKING",
          title: "Job done: how did it go?",
          anchor: "#review",
        });
      case "cancel": {
        const late = booking.cancellation?.late ?? false;
        const reason = booking.cancellation?.reason;
        return this.aboutBooking(booking, to, {
          kind: "BOOKING",
          title: late ? "Booking cancelled late" : "Booking cancelled",
          body: line(byName, booking.service.name, this.when(booking.scheduledAt), reason ? `“${clip(reason)}”` : null),
        });
      }
      case "no-show":
        return this.aboutBooking(booking, to, {
          kind: "BOOKING",
          title: "No-show reported",
          body: line(`${byName} says you didn't turn up`, booking.service.name, this.when(booking.scheduledAt)),
        });
      case "start":
        return; // they're together when it starts
    }
  }

  noShowDisputed(booking: BookingInfo, by: BookingSide): void {
    const byName = by === "customer" ? booking.customer.name : booking.provider.name;
    this.aboutBooking(booking, by === "customer" ? "provider" : "customer", {
      kind: "BOOKING",
      title: "No-show disputed",
      body: line(`${byName} disputed your report`, booking.service.name, this.when(booking.scheduledAt)),
    });
  }

  noShowNudge(booking: BookingInfo): void {
    this.aboutBooking(booking, "provider", { kind: "REMINDER", title: "Did this job happen?" });
  }

  bookingTimeProposed(booking: BookingInfo, change: { fromAt: string; toAt: string }, by: BookingSide): void {
    const byName = by === "customer" ? booking.customer.name : booking.provider.name;
    this.aboutBooking(booking, by === "customer" ? "provider" : "customer", {
      kind: "BOOKING",
      title: "New time asked for",
      body: line(`${byName} asked to move it to ${this.when(change.toAt)}`, booking.service.name),
    });
  }

  bookingTimeChanged(booking: BookingInfo & Pick<BookingDto, "status">, { by, how, confirmed = false }: BookingTimeMove): void {
    if (how === "moved") {
      return this.aboutBooking(booking, "provider", {
        kind: "BOOKING",
        title: "Request moved",
        body: line(`${booking.customer.name} moved it to ${this.when(booking.scheduledAt)}`, booking.service.name),
      });
    }
    // `by` asked; the other side accepted, so `by` is told.
    this.aboutBooking(booking, by, {
      kind: "BOOKING",
      title: confirmed ? "Booking confirmed at the new time" : "New time accepted",
    });
  }

  bookingTimeDeclined(booking: BookingInfo, toAt: string, by: BookingSide): void {
    const other = by === "customer" ? booking.provider.name : booking.customer.name;
    this.aboutBooking(booking, by, {
      kind: "BOOKING",
      title: "New time declined",
      body: line(`${other} kept ${this.when(booking.scheduledAt)}, not ${this.when(toAt)}`, booking.service.name),
    });
  }

  reviewPosted(booking: BookingInfo, review: { rating: number; comment: string | null }): void {
    this.aboutBooking(booking, "provider", {
      kind: "REVIEW",
      title: `New ${review.rating}-star review`,
      body: line(booking.customer.name, booking.service.name),
      anchor: "#review",
    });
  }

  reviewReplied(booking: BookingInfo): void {
    this.aboutBooking(booking, "customer", {
      kind: "REVIEW",
      title: "Reply to your review",
      body: line(booking.provider.name, booking.service.name),
      anchor: "#review",
    });
  }

  jobReminder(booking: BookingInfo): void {
    this.aboutBooking(booking, "customer", { kind: "REMINDER", title: "Your job is tomorrow" });
    this.aboutBooking(booking, "provider", { kind: "REMINDER", title: "You have a job tomorrow" });
  }

  jobReviewNudge(booking: BookingInfo): void {
    this.aboutBooking(booking, "customer", {
      kind: "REMINDER",
      title: "How did it go?",
      body: line(`Review ${booking.provider.name}`, booking.service.name),
      anchor: "#review",
    });
  }

  repeatBooked(booking: BookingInfo): void {
    this.aboutBooking(booking, "customer", {
      kind: "BOOKING",
      title: "Next repeat requested",
      body: line(
        `${booking.provider.name} still needs to accept it`,
        booking.service.name,
        this.when(booking.scheduledAt),
        booking.repeat ? `repeats ${repeatLabel(booking.repeat.everyWeeks)}` : null,
      ),
    });
  }

  repeatEnded(booking: BookingInfo, why: RepeatEnding): void {
    this.add(
      this.customer(booking),
      why.reason === "unavailable"
        ? {
            kind: "BOOKING",
            title: "Stopped repeating: pick a time",
            body: line(`${this.when(why.triedAt)} isn't free for ${booking.provider.name}`, booking.service.name),
            link: bookAgainPath(booking),
          }
        : {
            kind: "BOOKING",
            title: "Stopped repeating",
            body: line(`${booking.provider.name} isn't offering it any more`, booking.service.name),
            link: `/bookings/${booking.id}`,
          },
      { bookingId: booking.id },
    );
  }

  repeatStopped(booking: BookingInfo, by: BookingSide): void {
    const byName = by === "customer" ? booking.customer.name : booking.provider.name;
    this.aboutBooking(booking, by === "customer" ? "provider" : "customer", {
      kind: "BOOKING",
      title: "Stopped repeating",
      body: line(`${byName} stopped it`, booking.service.name),
    });
  }

  // ---------- Stays ----------

  private aboutStay(stay: RentalView, to: "renter" | "host", draft: Omit<Draft, "link" | "body"> & { body?: string; anchor?: string }) {
    const other = to === "renter" ? stay.host.name : stay.renter.name;
    this.add(
      to === "renter" ? () => this.directory.user(stay.renter.id) : () => this.directory.host(stay.host.id),
      {
        kind: draft.kind,
        title: draft.title,
        body: draft.body ?? line(other, stay.listing.title, `${formatDay(stay.startDate)} to ${formatDay(stay.endDate)}`),
        link: `/stays/${stay.id}${draft.anchor ?? ""}`,
      },
      { rentalId: stay.id },
    );
  }

  stayRequested(stay: RentalView): void {
    this.aboutStay(stay, "host", { kind: "STAY", title: "New stay request" });
  }

  stayChanged(stay: RentalView, action: RentalAction, by: "renter" | "host"): void {
    switch (action) {
      case "accept":
        return this.aboutStay(stay, "renter", { kind: "STAY", title: "Stay accepted" });
      case "decline":
        return this.aboutStay(stay, "renter", { kind: "STAY", title: "Stay request declined" });
      case "end":
        return this.aboutStay(stay, "renter", { kind: "STAY", title: "Stay ended: how was it?", anchor: "#review" });
      case "cancel":
        return this.aboutStay(stay, by === "renter" ? "host" : "renter", { kind: "STAY", title: "Stay cancelled" });
      case "start":
        return; // the host does this when the renter moves in
    }
  }

  moveInReminder(stay: RentalView): void {
    this.aboutStay(stay, "renter", { kind: "REMINDER", title: "You move in tomorrow" });
    this.aboutStay(stay, "host", { kind: "REMINDER", title: "Your renter moves in tomorrow" });
  }

  stayReviewNudge(stay: RentalView, to: { renter: boolean; host: boolean }): void {
    if (to.renter) this.aboutStay(stay, "renter", { kind: "REMINDER", title: "Review your stay", anchor: "#review" });
    if (to.host) this.aboutStay(stay, "host", { kind: "REMINDER", title: "Review your renter", anchor: "#review" });
  }

  // ---------- Moderation ----------

  roomTakenDown({ hostUserId, title, reason }: { hostUserId: string; title: string; reason: string }): void {
    this.add(() => this.directory.user(hostUserId), {
      kind: "ACCOUNT",
      title: "Room taken down",
      body: line(title, clip(reason)),
      link: "/hosting",
    });
  }

  hostingSuspended({ hostUserId, reason }: { hostUserId: string; reason: string }): void {
    this.add(() => this.directory.user(hostUserId), {
      kind: "ACCOUNT",
      title: "Hosting suspended",
      body: clip(reason),
      link: "/hosting",
    });
  }

  // ---------- Email only ----------

  passwordReset(): void {}
  emailConfirmation(): void {}
  /** The header already counts unread messages. */
  messageReceived(): void {}
}

/**
 * Sends every notification to each of `targets` (email and the bell). One that throws doesn't
 * stop the others; the error goes to `onError`.
 */
export function allOf(targets: Notifications[], onError: (error: unknown) => void): Notifications {
  const fanned = {} as Record<keyof Notifications, (...args: unknown[]) => void>;
  for (const key of Object.keys(noNotifications) as (keyof Notifications)[]) {
    fanned[key] = (...args) => {
      for (const target of targets) {
        try {
          (target[key] as (...args: unknown[]) => void).apply(target, args);
        } catch (error) {
          onError(error);
        }
      }
    };
  }
  return fanned as unknown as Notifications;
}
