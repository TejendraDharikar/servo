import { BookingStatus } from "../enums/booking-status.enum.js";
import { ConflictError } from "../errors/conflict.error.js";
import { ForbiddenError } from "../errors/forbidden.error.js";
import { ValidationError } from "../errors/validation.error.js";
import { assertValidJobLength } from "../scheduling/availability.js";
import { TIME_CHANGE_NOTICE_MS } from "./booking-time-change.entity.js";
import { CANCEL_REASON_MAX_LENGTH, isLateCancellation } from "../bookings/cancellation-rules.js";
import {
  NO_SHOW_GRACE_MINUTES,
  NO_SHOW_NOTE_MAX_LENGTH,
  NO_SHOW_REPORT_DAYS,
  canReportNoShow,
  noShowDisputeClosesAt,
} from "../bookings/no-show-rules.js";

export type BookingAction = "accept" | "reject" | "start" | "complete" | "cancel" | "no-show";

/** Which side of the booking is acting. */
export type BookingActor = "customer" | "provider";

interface TransitionRule {
  from: readonly BookingStatus[];
  to: BookingStatus;
  actors: readonly BookingActor[];
}

/**
 * The booking lifecycle. Every status change goes through this table, so the API's
 * checks and the actions offered in the UI (allowedActions) always agree.
 *
 *   PENDING ──accept──> ACCEPTED ──start──> IN_PROGRESS ──complete──> COMPLETED
 *      │                   │  │
 *      ├──reject──> REJECTED  └──no-show──> NO_SHOW
 *      └──cancel──> CANCELLED <──cancel──┘
 *
 * Timing matters too (see `timingProblem`): an accepted job can be cancelled only until its
 * start time, and a no-show reported only from a little after it, for a week.
 */
const TRANSITIONS: Record<BookingAction, TransitionRule> = {
  accept: { from: [BookingStatus.PENDING], to: BookingStatus.ACCEPTED, actors: ["provider"] },
  reject: { from: [BookingStatus.PENDING], to: BookingStatus.REJECTED, actors: ["provider"] },
  start: { from: [BookingStatus.ACCEPTED], to: BookingStatus.IN_PROGRESS, actors: ["provider"] },
  complete: { from: [BookingStatus.IN_PROGRESS], to: BookingStatus.COMPLETED, actors: ["provider"] },
  cancel: {
    from: [BookingStatus.PENDING, BookingStatus.ACCEPTED],
    to: BookingStatus.CANCELLED,
    actors: ["customer", "provider"],
  },
  "no-show": { from: [BookingStatus.ACCEPTED], to: BookingStatus.NO_SHOW, actors: ["customer", "provider"] },
};

const ACTION_ORDER: readonly BookingAction[] = ["accept", "reject", "start", "complete", "cancel", "no-show"];

const MAX_DAYS_AHEAD = 365;

/** Bookings whose time can still be changed. */
const TIME_CHANGEABLE: readonly BookingStatus[] = [BookingStatus.PENDING, BookingStatus.ACCEPTED];

const describeStatus = (status: BookingStatus) => status.toLowerCase().replace("_", " ");

export interface BookingProps {
  id: string;
  customerId: string;
  providerId: string;
  serviceId: string;
  scheduledAt: Date;
  address: string;
  details?: string | null;
  status: BookingStatus;
  /** Service price at the time of booking. */
  price: number;
  /** Service length at the time of booking; the provider is busy from scheduledAt for this long. */
  durationMinutes: number;
  /** The provider's cancellation window when it was booked, in hours; null before there were policies. */
  cancelWindowHours?: number | null;
  /** Who cancelled it, when and why; null unless cancelled. */
  cancellation?: BookingCancellation | null;
  /** Who reported that the other side didn't turn up, and any dispute; null unless reported. */
  noShow?: BookingNoShow | null;
  /** The repeat it's part of; null for a one-off job. */
  seriesId?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface BookingCancellation {
  at: Date;
  by: BookingActor;
  reason: string | null;
  /** Cancelled once accepted, inside the window before the job. */
  late: boolean;
}

export interface BookingNoShow {
  reportedAt: Date;
  /** Who reported it: the other side is the one who didn't turn up. */
  reportedBy: BookingActor;
  note: string | null;
  disputedAt: Date | null;
  disputeNote: string | null;
}

export interface RequestBookingInput {
  id: string;
  customerId: string;
  providerId: string;
  serviceId: string;
  scheduledAt: Date;
  address: string;
  details?: string | null;
  price: number;
  durationMinutes: number;
  /** The provider's cancellation window, copied so a later change doesn't affect this booking. */
  cancelWindowHours: number;
  seriesId?: string | null;
  now?: Date;
}

export class Booking {
  private props: BookingProps;

  constructor(props: BookingProps) {
    this.props = { ...props };
    this.validate();
  }

  /** Creates a new booking request (status PENDING). */
  static request(input: RequestBookingInput): Booking {
    const now = input.now ?? new Date();
    if (Number.isNaN(input.scheduledAt.getTime()) || input.scheduledAt <= now) {
      throw new ValidationError("Choose a date and time in the future.");
    }
    const latest = new Date(now.getTime() + MAX_DAYS_AHEAD * 86_400_000);
    if (input.scheduledAt > latest) {
      throw new ValidationError(`Bookings can be made up to ${MAX_DAYS_AHEAD} days ahead.`);
    }
    return new Booking({
      id: input.id,
      customerId: input.customerId,
      providerId: input.providerId,
      serviceId: input.serviceId,
      scheduledAt: input.scheduledAt,
      address: input.address.trim(),
      details: input.details?.trim() || null,
      status: BookingStatus.PENDING,
      price: input.price,
      durationMinutes: input.durationMinutes,
      cancelWindowHours: input.cancelWindowHours,
      cancellation: null,
      seriesId: input.seriesId ?? null,
      createdAt: now,
      updatedAt: now,
    });
  }

  /** Actions `actor` may take now on a booking in `status`, booked for `scheduledAt`. */
  static allowedActions(status: BookingStatus, actor: BookingActor, scheduledAt: Date, now: Date): BookingAction[] {
    return ACTION_ORDER.filter((action) => {
      const rule = TRANSITIONS[action];
      return rule.from.includes(status) && rule.actors.includes(actor) && !timingProblem(action, status, scheduledAt, now);
    });
  }

  /** The other side of a no-show report may dispute it once, within a week of the report. */
  static canDisputeNoShow(status: BookingStatus, noShow: BookingNoShow | null, actor: BookingActor, now: Date): boolean {
    return (
      status === BookingStatus.NO_SHOW &&
      noShow !== null &&
      noShow.reportedBy !== actor &&
      noShow.disputedAt === null &&
      now.getTime() <= noShowDisputeClosesAt(noShow.reportedAt).getTime()
    );
  }

  /** Only the customer reviews, and only once the job is completed. One review per booking is enforced on save. */
  static canBeReviewed(status: BookingStatus, actor: BookingActor): boolean {
    return status === BookingStatus.COMPLETED && actor === "customer";
  }

  /** True while the booking is pending or accepted and more than an hour off. */
  static canChangeTime(status: BookingStatus, scheduledAt: Date, now: Date): boolean {
    return TIME_CHANGEABLE.includes(status) && scheduledAt.getTime() - now.getTime() >= TIME_CHANGE_NOTICE_MS;
  }

  /**
   * How a new time asked for by `actor` takes effect: at once for the customer of a request the
   * provider hasn't accepted (nothing was promised yet), otherwise once the other side agrees.
   */
  static timeChangeTakesEffect(status: BookingStatus, actor: BookingActor): "now" | "when-accepted" {
    return status === BookingStatus.PENDING && actor === "customer" ? "now" : "when-accepted";
  }

  get id(): string {
    return this.props.id;
  }

  get customerId(): string {
    return this.props.customerId;
  }

  get providerId(): string {
    return this.props.providerId;
  }

  get serviceId(): string {
    return this.props.serviceId;
  }

  get scheduledAt(): Date {
    return this.props.scheduledAt;
  }

  get address(): string {
    return this.props.address;
  }

  get details(): string | null | undefined {
    return this.props.details;
  }

  get status(): BookingStatus {
    return this.props.status;
  }

  get price(): number {
    return this.props.price;
  }

  get durationMinutes(): number {
    return this.props.durationMinutes;
  }

  get cancelWindowHours(): number | null {
    return this.props.cancelWindowHours ?? null;
  }

  get cancellation(): BookingCancellation | null {
    return this.props.cancellation ?? null;
  }

  get noShow(): BookingNoShow | null {
    return this.props.noShow ?? null;
  }

  /** When the job is expected to finish. */
  get seriesId(): string | null {
    return this.props.seriesId ?? null;
  }

  get endsAt(): Date {
    return new Date(this.props.scheduledAt.getTime() + this.props.durationMinutes * 60_000);
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  /**
   * Applies a lifecycle action, enforcing who may do it, from which status and when. Cancelling
   * records who, when and why; cancelling an accepted job late needs a reason. Reporting a
   * no-show records who reported it, when, and their note (`reason`, optional).
   */
  perform(action: BookingAction, actor: BookingActor, { now = new Date(), reason }: { now?: Date; reason?: string | null } = {}): void {
    const rule = TRANSITIONS[action];
    if (!rule.actors.includes(actor)) {
      throw new ForbiddenError(`Only the ${rule.actors.join(" or ")} can ${action} this booking.`);
    }
    if (!rule.from.includes(this.props.status)) {
      throw new ConflictError(
        `This booking is ${describeStatus(this.props.status)} and can't be ${PAST_TENSE[action]} now.`,
      );
    }
    const timing = timingProblem(action, this.props.status, this.props.scheduledAt, now);
    if (timing) throw new ConflictError(timing);
    if (action === "no-show") {
      const note = reason?.trim() || null;
      if (note && note.length > NO_SHOW_NOTE_MAX_LENGTH) {
        throw new ValidationError(`Keep the note under ${NO_SHOW_NOTE_MAX_LENGTH} characters.`);
      }
      this.props = {
        ...this.props,
        noShow: { reportedAt: now, reportedBy: actor, note, disputedAt: null, disputeNote: null },
      };
    }
    if (action === "cancel") {
      const late = isLateCancellation(this.props, now);
      const why = reason?.trim() || null;
      if (late && !why) {
        const message = `It's less than ${this.props.cancelWindowHours} hours before the job, so say why you're cancelling.`;
        throw new ValidationError(message, [{ path: ["reason"], message }]);
      }
      if (why && why.length > CANCEL_REASON_MAX_LENGTH) {
        throw new ValidationError(`Keep the reason under ${CANCEL_REASON_MAX_LENGTH} characters.`);
      }
      this.props = { ...this.props, cancellation: { at: now, by: actor, reason: why, late } };
    }
    this.props = { ...this.props, status: rule.to, updatedAt: now };
  }

  /** `actor` disputes the other side's no-show report, saying why. */
  disputeNoShow(actor: BookingActor, note: string, now: Date = new Date()): void {
    const noShow = this.props.noShow ?? null;
    if (this.props.status !== BookingStatus.NO_SHOW || !noShow) {
      throw new ConflictError("Nobody reported a no-show for this booking.");
    }
    if (noShow.reportedBy === actor) throw new ForbiddenError("You reported this no-show, so you can't dispute it.");
    if (noShow.disputedAt) throw new ConflictError("You've already disputed this report.");
    if (!Booking.canDisputeNoShow(this.props.status, noShow, actor, now)) {
      throw new ConflictError("Reports can be disputed for 7 days after they're made, and that time has passed.");
    }
    const why = note.trim();
    if (!why) {
      const message = "Say what happened: the other side will see it.";
      throw new ValidationError(message, [{ path: ["note"], message }]);
    }
    if (why.length > NO_SHOW_NOTE_MAX_LENGTH) {
      throw new ValidationError(`Keep it under ${NO_SHOW_NOTE_MAX_LENGTH} characters.`);
    }
    this.props = { ...this.props, noShow: { ...noShow, disputedAt: now, disputeNote: why } };
  }

  /** Checks that this booking may be moved to `newStart` now. */
  assertCanMoveTo(newStart: Date, now: Date): void {
    if (!TIME_CHANGEABLE.includes(this.props.status)) {
      throw new ConflictError(`This booking is ${describeStatus(this.props.status)}, so its time can't be changed.`);
    }
    if (!Booking.canChangeTime(this.props.status, this.props.scheduledAt, now)) {
      throw new ConflictError("The job starts within the hour, so its time can't be changed now. Send a message instead.");
    }
    if (Number.isNaN(newStart.getTime()) || newStart.getTime() < now.getTime() + TIME_CHANGE_NOTICE_MS) {
      throw new ValidationError("Choose a time at least an hour from now.");
    }
    if (newStart.getTime() > now.getTime() + MAX_DAYS_AHEAD * 86_400_000) {
      throw new ValidationError(`Bookings can be made up to ${MAX_DAYS_AHEAD} days ahead.`);
    }
    if (newStart.getTime() === this.props.scheduledAt.getTime()) {
      throw new ValidationError("That's the time it's booked for already. Choose another time.");
    }
  }

  /**
   * Moves the job to `newStart`. With `confirm`, a pending request also becomes accepted: the
   * customer agreeing to a time the provider offered.
   */
  moveTo(newStart: Date, { confirm = false }: { confirm?: boolean } = {}): void {
    if (!TIME_CHANGEABLE.includes(this.props.status)) {
      throw new ConflictError(`This booking is ${describeStatus(this.props.status)}, so its time can't be changed.`);
    }
    const status = confirm && this.props.status === BookingStatus.PENDING ? BookingStatus.ACCEPTED : this.props.status;
    this.props = { ...this.props, scheduledAt: newStart, status, updatedAt: new Date() };
  }

  private validate(): void {
    if (!this.props.address || this.props.address.trim().length === 0) {
      throw new ValidationError("Booking address cannot be empty.");
    }
    if (!Number.isFinite(this.props.price) || this.props.price < 0) {
      throw new ValidationError("Booking price cannot be negative.");
    }
    assertValidJobLength(this.props.durationMinutes);
  }

  toJSON(): BookingProps {
    return { ...this.props };
  }
}

const PAST_TENSE: Record<BookingAction, string> = {
  accept: "accepted",
  reject: "rejected",
  start: "started",
  complete: "completed",
  cancel: "cancelled",
  "no-show": "reported as a no-show",
};

/**
 * Why `action` can't be taken now because of the job's time, or null if the time is fine. Once
 * an accepted job's start time has passed it either happened (start) or someone didn't turn up
 * (no-show), so it can no longer be cancelled.
 */
function timingProblem(action: BookingAction, status: BookingStatus, scheduledAt: Date, now: Date): string | null {
  if (action === "cancel" && status === BookingStatus.ACCEPTED && now.getTime() >= scheduledAt.getTime()) {
    return `The job's start time has passed, so it can't be cancelled. If the other side didn't turn up, you can report it from ${NO_SHOW_GRACE_MINUTES} minutes after the start time.`;
  }
  if (action === "no-show" && !canReportNoShow(status, scheduledAt, now)) {
    return now.getTime() < scheduledAt.getTime() + NO_SHOW_GRACE_MINUTES * 60_000
      ? `You can report a no-show from ${NO_SHOW_GRACE_MINUTES} minutes after the start time.`
      : `No-shows can be reported for up to ${NO_SHOW_REPORT_DAYS} days after the job, and that time has passed.`;
  }
  return null;
}
