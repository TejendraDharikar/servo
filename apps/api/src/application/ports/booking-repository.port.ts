import type { Booking } from "../../domain/entities/booking.entity.js";
import type { BookingTimeChange } from "../../domain/entities/booking-time-change.entity.js";
import type { BookingStatus } from "../../domain/enums/booking-status.enum.js";
import type { NewBookingSeries } from "./booking-series-repository.port.js";

export interface BookingRepository {
  findById(id: string): Promise<Booking | null>;
  /** Saves a new booking; with `series`, also the repeat it starts (the booking's seriesId must match). */
  create(booking: Booking, series?: NewBookingSeries): Promise<Booking>;
  /**
   * Saves a status change only if the stored status is still `expectedStatus`, so two
   * simultaneous actions can't both win ("stale" if it had changed). Accepting is refused
   * ("unavailable") when the provider already holds an overlapping job; accepts for one
   * provider are serialised, so two overlapping jobs can never both be accepted.
   * Moving to COMPLETED also counts a completed job for the provider.
   * An open request for a new time is closed (EXPIRED): it was asked for before this change.
   */
  saveStatusChange(booking: Booking, expectedStatus: BookingStatus): Promise<BookingSaveResult>;
  /** Saves the dispute of a no-show report; false if it was disputed already (only once). */
  saveNoShowDispute(booking: Booking): Promise<boolean>;

  /** The booking's open request for a new time, if there is one. */
  findOpenTimeChange(bookingId: string): Promise<BookingTimeChange | null>;
  /**
   * Saves a new request for a new time, closing `replaces` (an older open request) as
   * WITHDRAWN or EXPIRED in the same step. The booking row is locked meanwhile, so a booking
   * never has two open requests: "stale" if the booking's status or time is no longer
   * `expected`, or an open request other than `replaces` exists.
   */
  addTimeChange(change: BookingTimeChange, expected: BookingSnapshot, replaces: ReplacedTimeChange | null): Promise<"saved" | "stale">;
  /**
   * Moves the booking to its new time (and status, if that changed) and clears its day-before
   * reminder. `change` is either the open request being accepted or a new record of a move
   * that needed no agreement (then `replaces` is closed in the same step). If the booking holds
   * the provider's time afterwards, the new time is checked like accepting a booking:
   * "unavailable" if the provider holds an overlapping job. "stale" if the booking or the
   * request changed meanwhile.
   */
  moveBooking(
    booking: Booking,
    expected: BookingSnapshot,
    change: BookingTimeChange,
    replaces: ReplacedTimeChange | null,
  ): Promise<BookingSaveResult>;
  /** Saves a declined or withdrawn request; false if it was no longer open. */
  closeTimeChange(change: BookingTimeChange): Promise<boolean>;
}

export type BookingSaveResult = "saved" | "stale" | "unavailable";

/** What a booking looked like when it was read, so a save can tell whether it changed since. */
export interface BookingSnapshot {
  status: BookingStatus;
  scheduledAt: Date;
}

/** An older open request that a new one replaces, and how it ends. */
export interface ReplacedTimeChange {
  id: string;
  status: "WITHDRAWN" | "EXPIRED";
}
