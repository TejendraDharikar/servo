import { BookingStatus } from "../enums/booking-status.enum.js";

/**
 * How long before a job an accepted booking can be cancelled without it counting as late.
 * Servo takes no payments, so a late cancellation costs nothing; it's recorded, needs a reason,
 * and is counted where people decide whom to book or accept.
 */
export type CancellationPolicy = "FLEXIBLE" | "STANDARD" | "STRICT";

export const CANCELLATION_POLICIES: readonly CancellationPolicy[] = ["FLEXIBLE", "STANDARD", "STRICT"];

export const CANCEL_WINDOW_HOURS: Record<CancellationPolicy, number> = {
  FLEXIBLE: 4,
  STANDARD: 24,
  STRICT: 48,
};

export const DEFAULT_CANCELLATION_POLICY: CancellationPolicy = "STANDARD";

/** Late cancellations are counted over this many days. */
export const LATE_CANCELLATION_DAYS = 365;

export const CANCEL_REASON_MAX_LENGTH = 500;

const HOUR_MS = 3_600_000;

/** Until when cancelling is free; null for bookings made before there were policies. */
export function freeCancellationUntil(scheduledAt: Date, windowHours: number | null | undefined): Date | null {
  return windowHours == null ? null : new Date(scheduledAt.getTime() - windowHours * HOUR_MS);
}

/**
 * Cancelling now would be late: the booking is accepted and the window before the job has
 * begun. Requests nobody accepted are never late, and nor are bookings without a policy.
 */
export function isLateCancellation(
  booking: { status: BookingStatus; scheduledAt: Date; cancelWindowHours?: number | null },
  now: Date,
): boolean {
  const freeUntil = freeCancellationUntil(booking.scheduledAt, booking.cancelWindowHours);
  return booking.status === BookingStatus.ACCEPTED && freeUntil !== null && now.getTime() >= freeUntil.getTime();
}
