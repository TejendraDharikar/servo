import { RentalStatus, StayType } from "../enums/rental.enum.js";
import { ConflictError } from "../errors/conflict.error.js";
import { ForbiddenError } from "../errors/forbidden.error.js";
import { ValidationError } from "../errors/validation.error.js";
import {
  addDays,
  daysBetween,
  formatCalendarDate,
  startOfUtcDay,
  wholeMonthsBetween,
} from "../values/calendar-date.js";
import { MAX_STAY, stayUnits } from "./room-listing.entity.js";

export type RentalAction = "accept" | "decline" | "start" | "end" | "cancel";

/** Which side of the stay is acting. */
export type RentalActor = "renter" | "host";

interface TransitionRule {
  from: readonly RentalStatus[];
  to: RentalStatus;
  actors: readonly RentalActor[];
}

/**
 * The stay lifecycle. Every status change goes through this table, so the API's checks and
 * the actions offered in the UI (allowedActions) always agree.
 *
 *   PENDING ──accept──> ACCEPTED ──start──> ACTIVE ──end──> ENDED
 *      │                   │
 *      ├──decline──> DECLINED
 *      └──cancel──> CANCELLED <──cancel──┘
 */
const TRANSITIONS: Record<RentalAction, TransitionRule> = {
  accept: { from: [RentalStatus.PENDING], to: RentalStatus.ACCEPTED, actors: ["host"] },
  decline: { from: [RentalStatus.PENDING], to: RentalStatus.DECLINED, actors: ["host"] },
  start: { from: [RentalStatus.ACCEPTED], to: RentalStatus.ACTIVE, actors: ["host"] },
  end: { from: [RentalStatus.ACTIVE], to: RentalStatus.ENDED, actors: ["host"] },
  cancel: {
    from: [RentalStatus.PENDING, RentalStatus.ACCEPTED],
    to: RentalStatus.CANCELLED,
    actors: ["renter", "host"],
  },
};

const ACTION_ORDER: readonly RentalAction[] = ["accept", "decline", "start", "end", "cancel"];

const PAST_TENSE: Record<RentalAction, string> = {
  accept: "accepted",
  decline: "declined",
  start: "started",
  end: "ended",
  cancel: "cancelled",
};

const MAX_DAYS_AHEAD = 365;

export interface RentalRequestProps {
  id: string;
  listingId: string;
  renterId: string;
  hostId: string;
  startDate: Date;
  endDate: Date;
  stayType: StayType;
  /** Per month or night, from the listing at request time. */
  price: number;
  total: number;
  /** The listing's deposit and house rules at request time: the terms both sides saw. */
  deposit: number | null;
  houseRules: string | null;
  message: string | null;
  status: RentalStatus;
  /** Set when the host ends the stay. */
  endedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Both sides have this long after the stay ends to review it. */
export const REVIEW_WINDOW_DAYS = 14;

/** Last moment to review a stay that ended at `endedAt`. */
export function reviewDeadline(endedAt: Date): Date {
  return new Date(endedAt.getTime() + REVIEW_WINDOW_DAYS * 86_400_000);
}

/** What a request needs to know about the room. */
export interface RequestableListing {
  id: string;
  hostId: string;
  /** The host's account, so people can't request their own room. */
  hostUserId: string;
  stayType: StayType;
  price: number;
  minStay: number;
  availableFrom: Date;
  deposit: number | null;
  houseRules: string | null;
  isActive: boolean;
  /** An admin took the room down, or suspended the host's hosting. */
  takenDown: boolean;
}

export interface RequestStayInput {
  id: string;
  listing: RequestableListing;
  renterId: string;
  startDate: Date;
  endDate: Date;
  message?: string | null;
  now?: Date;
}

/** Months or nights between the two days, checked against the listing's rules. */
export function countStayUnits(stayType: StayType, startDate: Date, endDate: Date): number {
  if (endDate <= startDate) throw new ValidationError("The move-out date must be after the move-in date.");
  if (stayType === StayType.NIGHTLY) return daysBetween(startDate, endDate);
  const months = wholeMonthsBetween(startDate, endDate);
  if (months === null) {
    throw new ValidationError("Monthly rooms are rented in whole months: move out on the same day of a later month.");
  }
  return months;
}

/** Whether two stays share at least one night. The move-out day is free for the next renter. */
export function staysOverlap(a: { startDate: Date; endDate: Date }, b: { startDate: Date; endDate: Date }): boolean {
  return a.startDate < b.endDate && b.startDate < a.endDate;
}

export class RentalRequest {
  private props: RentalRequestProps;

  constructor(props: RentalRequestProps) {
    this.props = { ...props };
  }

  /** A renter asks for a room for some dates (status PENDING). */
  static request(input: RequestStayInput): RentalRequest {
    const { listing } = input;
    const now = input.now ?? new Date();
    const today = startOfUtcDay(now);

    if (listing.hostUserId === input.renterId) throw new ForbiddenError("You can't request your own room.");
    if (!listing.isActive) throw new ValidationError("This room isn't taking requests right now.");

    // One day of slack: "today" for a visitor west of UTC can be yesterday in UTC.
    if (input.startDate < addDays(today, -1)) throw new ValidationError("Choose a move-in date from today on.");
    if (input.startDate < listing.availableFrom) {
      throw new ValidationError(`This room is available from ${formatCalendarDate(listing.availableFrom)}.`);
    }
    if (input.startDate > addDays(today, MAX_DAYS_AHEAD)) {
      throw new ValidationError(`Requests can be made up to ${MAX_DAYS_AHEAD} days ahead.`);
    }

    const units = countStayUnits(listing.stayType, input.startDate, input.endDate);
    if (units < listing.minStay) {
      throw new ValidationError(`The minimum stay is ${stayUnits(listing.stayType, listing.minStay)}.`);
    }
    const max = MAX_STAY[listing.stayType];
    if (units > max) throw new ValidationError(`The longest stay you can request is ${stayUnits(listing.stayType, max)}.`);

    return new RentalRequest({
      id: input.id,
      listingId: listing.id,
      renterId: input.renterId,
      hostId: listing.hostId,
      startDate: input.startDate,
      endDate: input.endDate,
      stayType: listing.stayType,
      price: listing.price,
      total: Math.round(listing.price * units * 100) / 100,
      deposit: listing.deposit,
      houseRules: listing.houseRules,
      message: input.message?.trim() || null,
      status: RentalStatus.PENDING,
      endedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  /** Actions `actor` may take on a stay in `status`. */
  static allowedActions(status: RentalStatus, actor: RentalActor): RentalAction[] {
    return ACTION_ORDER.filter((action) => {
      const rule = TRANSITIONS[action];
      return rule.from.includes(status) && rule.actors.includes(actor);
    });
  }

  /** Either side may review once the stay has ended, until the window closes. */
  static canBeReviewed(status: RentalStatus, endedAt: Date | null, now = new Date()): boolean {
    return status === RentalStatus.ENDED && endedAt !== null && now <= reviewDeadline(endedAt);
  }

  get id(): string {
    return this.props.id;
  }
  get listingId(): string {
    return this.props.listingId;
  }
  get renterId(): string {
    return this.props.renterId;
  }
  get hostId(): string {
    return this.props.hostId;
  }
  get startDate(): Date {
    return this.props.startDate;
  }
  get endDate(): Date {
    return this.props.endDate;
  }
  get status(): RentalStatus {
    return this.props.status;
  }
  get endedAt(): Date | null {
    return this.props.endedAt;
  }

  /** Applies a lifecycle action, enforcing who may do it and from which status. */
  perform(action: RentalAction, actor: RentalActor, now = new Date()): void {
    const rule = TRANSITIONS[action];
    if (!rule.actors.includes(actor)) {
      throw new ForbiddenError(`Only the ${rule.actors.join(" or ")} can ${action} this stay.`);
    }
    if (!rule.from.includes(this.props.status)) {
      throw new ConflictError(
        `This stay is ${this.props.status.toLowerCase()} and can't be ${PAST_TENSE[action]} now.`,
      );
    }
    if (action === "start" && startOfUtcDay(now) < addDays(this.props.startDate, -1)) {
      throw new ConflictError(`The stay can be started from ${formatCalendarDate(this.props.startDate)}.`);
    }
    this.props = {
      ...this.props,
      status: rule.to,
      updatedAt: now,
      endedAt: rule.to === RentalStatus.ENDED ? now : this.props.endedAt,
    };
  }

  toJSON(): RentalRequestProps {
    return { ...this.props };
  }
}
