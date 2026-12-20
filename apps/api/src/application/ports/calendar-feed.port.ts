import type { CalendarBooking, CalendarStay } from "../calendar/calendar-events.js";

/** Signed links to someone's calendar feed. A link names a version: a newer one replaces it. */
export interface CalendarFeedLinks {
  token(userId: string, version: number): string;
  /** Null when the token wasn't made by `token`. */
  read(token: string): { userId: string; version: number } | null;
}

export interface CalendarFeedRepository {
  /** Null for accounts that don't exist or were deleted. */
  getFeed(userId: string): Promise<{ on: boolean; version: number } | null>;
  setFeed(userId: string, feed: { on: boolean; version: number }): Promise<void>;
  /** Accepted and started jobs from `since`, as the customer and as the pro, soonest first. */
  bookings(userId: string, since: Date, limit: number): Promise<CalendarBooking[]>;
  /** Accepted and started stays ending on or after `since` ("YYYY-MM-DD"), as renter and as host. */
  stays(userId: string, since: string, limit: number): Promise<CalendarStay[]>;
}
