import { BookingStatus } from "../enums/booking-status.enum.js";

/**
 * No-shows: once an accepted job's time has come and gone without it being started, either
 * side can report that the other didn't turn up. The other side can dispute a report once.
 * Reports are counted where people decide whom to book or accept, disputed ones shown as such.
 */

/** Reporting opens this long after the start time, so someone running a little late isn't reported. */
export const NO_SHOW_GRACE_MINUTES = 30;

/** Reporting closes this many days after the start time. */
export const NO_SHOW_REPORT_DAYS = 7;

/** A report can be disputed for this many days after it was made. */
export const NO_SHOW_DISPUTE_DAYS = 7;

/** No-shows are counted over this many days, like late cancellations. */
export const NO_SHOW_COUNT_DAYS = 365;

/** The provider is asked whether a job that was never started happened this long after its start time. */
export const NO_SHOW_NUDGE_AFTER_MS = 24 * 3_600_000;

export const NO_SHOW_NOTE_MAX_LENGTH = 500;

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

/** When reporting a no-show becomes possible. */
export function noShowReportOpensAt(scheduledAt: Date): Date {
  return new Date(scheduledAt.getTime() + NO_SHOW_GRACE_MINUTES * MINUTE_MS);
}

/** When reporting a no-show stops being possible. */
export function noShowReportClosesAt(scheduledAt: Date): Date {
  return new Date(scheduledAt.getTime() + NO_SHOW_REPORT_DAYS * DAY_MS);
}

/** An accepted job that was never started, with its time past by the grace period and the report window still open. */
export function canReportNoShow(status: BookingStatus, scheduledAt: Date, now: Date): boolean {
  return (
    status === BookingStatus.ACCEPTED &&
    now.getTime() >= noShowReportOpensAt(scheduledAt).getTime() &&
    now.getTime() <= noShowReportClosesAt(scheduledAt).getTime()
  );
}

/** Until when a report made at `reportedAt` can be disputed. */
export function noShowDisputeClosesAt(reportedAt: Date): Date {
  return new Date(reportedAt.getTime() + NO_SHOW_DISPUTE_DAYS * DAY_MS);
}

/** The side that didn't turn up, according to a report by `reportedBy`. */
export function absentSide(reportedBy: "customer" | "provider"): "customer" | "provider" {
  return reportedBy === "customer" ? "provider" : "customer";
}
