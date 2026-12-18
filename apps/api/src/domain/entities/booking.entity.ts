import { BookingStatus } from "../enums/booking-status.enum.js";
import { ConflictError } from "../errors/conflict.error.js";
import { ForbiddenError } from "../errors/forbidden.error.js";
import { ValidationError } from "../errors/validation.error.js";
import { assertValidJobLength } from "../scheduling/availability.js";

export type BookingAction = "accept" | "reject" | "start" | "complete" | "cancel";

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
 *      │                   │
 *      ├──reject──> REJECTED
 *      └──cancel──> CANCELLED <──cancel──┘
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
};

const ACTION_ORDER: readonly BookingAction[] = ["accept", "reject", "start", "complete", "cancel"];

const MAX_DAYS_AHEAD = 365;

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
  createdAt: Date;
  updatedAt: Date;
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
      createdAt: now,
      updatedAt: now,
    });
  }

  /** Actions `actor` may take on a booking in `status`. */
  static allowedActions(status: BookingStatus, actor: BookingActor): BookingAction[] {
    return ACTION_ORDER.filter((action) => {
      const rule = TRANSITIONS[action];
      return rule.from.includes(status) && rule.actors.includes(actor);
    });
  }

  /** Only the customer reviews, and only once the job is completed. One review per booking is enforced on save. */
  static canBeReviewed(status: BookingStatus, actor: BookingActor): boolean {
    return status === BookingStatus.COMPLETED && actor === "customer";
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

  /** When the job is expected to finish. */
  get endsAt(): Date {
    return new Date(this.props.scheduledAt.getTime() + this.props.durationMinutes * 60_000);
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  /** Applies a lifecycle action, enforcing who may do it and from which status. */
  perform(action: BookingAction, actor: BookingActor): void {
    const rule = TRANSITIONS[action];
    if (!rule.actors.includes(actor)) {
      throw new ForbiddenError(`Only the ${rule.actors.join(" or ")} can ${action} this booking.`);
    }
    if (!rule.from.includes(this.props.status)) {
      throw new ConflictError(
        `This booking is ${this.props.status.toLowerCase().replace("_", " ")} and can't be ${PAST_TENSE[action]} now.`,
      );
    }
    this.props = { ...this.props, status: rule.to, updatedAt: new Date() };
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
};
