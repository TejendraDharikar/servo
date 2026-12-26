import type { RepeatEndReason } from "@servo/contracts";
import type { RepeatEveryWeeks } from "../../domain/bookings/repeat-rules.js";

/** A repeating job: what to book each time, and when it stopped. */
export interface BookingSeries {
  id: string;
  customerId: string;
  providerId: string;
  serviceId: string;
  everyWeeks: RepeatEveryWeeks;
  /** The first job's time; later ones keep its weekday and clock time. */
  anchorAt: Date;
  address: string;
  details: string | null;
  endedAt: Date | null;
  endReason: RepeatEndReason | null;
}

export type NewBookingSeries = Omit<BookingSeries, "endedAt" | "endReason">;

export interface BookingSeriesRepository {
  findById(id: string): Promise<BookingSeries | null>;
  /** Stops it, so nothing more is booked; false if it had stopped already. */
  end(id: string, reason: RepeatEndReason, at: Date): Promise<boolean>;
}
