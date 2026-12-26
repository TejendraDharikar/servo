/**
 * Finds bookings and stays a reminder is due for. Each `claim…` marks what it returns as sent
 * in the same statement, so a reminder goes out once even with several API instances, and
 * a reminder that fails to send isn't retried (better than sending it twice).
 */
export interface ReminderRepository {
  /**
   * Accepted jobs starting after `from` and by `to` that were booked (or last moved) at least
   * `bookedAheadMs` before they start.
   */
  claimJobReminders(window: { from: Date; to: Date }, bookedAheadMs: number, now: Date): Promise<string[]>;
  /** Accepted stays moving in on `day` ("YYYY-MM-DD"), requested before `requestedBefore`. */
  claimMoveInReminders(day: string, requestedBefore: Date, now: Date): Promise<string[]>;
  /** Completed jobs, finished (last updated) between `from` and `to`, that the customer hasn't reviewed. */
  claimJobReviewNudges(finished: { from: Date; to: Date }, now: Date): Promise<string[]>;
  /**
   * Accepted jobs, never started, whose start time was between `from` and `to`: the provider
   * is asked whether it happened.
   */
  claimNoShowNudges(started: { from: Date; to: Date }, now: Date): Promise<string[]>;
  /** Ended stays, ended between `from` and `to`, that one side or both haven't reviewed. */
  claimStayReviewNudges(
    ended: { from: Date; to: Date },
    now: Date,
  ): Promise<{ id: string; renterReviewed: boolean; hostReviewed: boolean }[]>;
}
