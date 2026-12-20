import { ConflictError } from "../errors/conflict.error.js";
import { ForbiddenError } from "../errors/forbidden.error.js";
import { ValidationError } from "../errors/validation.error.js";
import { MIN_NOTICE_MINUTES } from "../scheduling/availability.js";
import type { BookingActor } from "./booking.entity.js";

export type TimeChangeStatus = "PROPOSED" | "ACCEPTED" | "DECLINED" | "WITHDRAWN" | "EXPIRED";

export type TimeChangeAction = "accept" | "decline" | "withdraw";

/** A time can be changed until this long before the job, and a new time must be at least this far off. */
export const TIME_CHANGE_NOTICE_MS = MIN_NOTICE_MINUTES * 60_000;

export interface BookingTimeChangeProps {
  id: string;
  bookingId: string;
  /** The booking's time when this was asked for. */
  fromAt: Date;
  toAt: Date;
  proposedBy: BookingActor;
  status: TimeChangeStatus;
  createdAt: Date;
  decidedAt: Date | null;
}

/** True while both the job and the time asked for are far enough off to move between them. */
export function isTimeChangePossible(change: { fromAt: Date; toAt: Date }, bookingStart: Date, now: Date): boolean {
  const earliest = now.getTime() + TIME_CHANGE_NOTICE_MS;
  return change.toAt.getTime() >= earliest && bookingStart.getTime() >= earliest;
}

/**
 * A request for a new time. One side asks; the booking keeps its time until the other side
 * accepts. The one who asked may withdraw it, the other side may decline it.
 */
export class BookingTimeChange {
  private props: BookingTimeChangeProps;

  constructor(props: BookingTimeChangeProps) {
    this.props = { ...props };
  }

  /** A request waiting for the other side. */
  static propose(input: { id: string; bookingId: string; fromAt: Date; toAt: Date; by: BookingActor; now: Date }): BookingTimeChange {
    return new BookingTimeChange({
      id: input.id,
      bookingId: input.bookingId,
      fromAt: input.fromAt,
      toAt: input.toAt,
      proposedBy: input.by,
      status: "PROPOSED",
      createdAt: input.now,
      decidedAt: null,
    });
  }

  /** A move that needed nobody's agreement (the customer of a pending request), recorded as accepted. */
  static moved(input: { id: string; bookingId: string; fromAt: Date; toAt: Date; by: BookingActor; now: Date }): BookingTimeChange {
    return new BookingTimeChange({
      ...BookingTimeChange.propose(input).toJSON(),
      status: "ACCEPTED",
      decidedAt: input.now,
    });
  }

  /** What `actor` may do with a request in this state. */
  static actionsFor(
    change: { status: TimeChangeStatus; proposedBy: BookingActor; fromAt: Date; toAt: Date },
    actor: BookingActor,
    bookingStart: Date,
    now: Date,
  ): TimeChangeAction[] {
    if (change.status !== "PROPOSED") return [];
    if (change.proposedBy === actor) return ["withdraw"];
    return isTimeChangePossible(change, bookingStart, now) ? ["accept", "decline"] : ["decline"];
  }

  get id(): string {
    return this.props.id;
  }

  get bookingId(): string {
    return this.props.bookingId;
  }

  get fromAt(): Date {
    return this.props.fromAt;
  }

  get toAt(): Date {
    return this.props.toAt;
  }

  get proposedBy(): BookingActor {
    return this.props.proposedBy;
  }

  get status(): TimeChangeStatus {
    return this.props.status;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get decidedAt(): Date | null {
    return this.props.decidedAt;
  }

  get isOpen(): boolean {
    return this.props.status === "PROPOSED";
  }

  /** Accepts, declines or withdraws the request, enforcing who may and whether it's still possible. */
  decide(action: TimeChangeAction, actor: BookingActor, bookingStart: Date, now: Date): void {
    if (!this.isOpen) throw new ConflictError("That request for a new time has already been answered.");
    const asker = this.props.proposedBy === actor;
    if (action === "withdraw" && !asker) {
      throw new ForbiddenError("Only the one who asked for the new time can withdraw it.");
    }
    if (action !== "withdraw" && asker) {
      throw new ForbiddenError(`The ${actor === "customer" ? "provider" : "customer"} decides on a new time you asked for.`);
    }
    if (action === "accept" && !isTimeChangePossible(this.props, bookingStart, now)) {
      throw new ValidationError("That time is too close now. Decline it and ask for another one.");
    }
    const status: TimeChangeStatus = action === "accept" ? "ACCEPTED" : action === "decline" ? "DECLINED" : "WITHDRAWN";
    this.props = { ...this.props, status, decidedAt: now };
  }

  toJSON(): BookingTimeChangeProps {
    return { ...this.props };
  }
}
