import type { BookingDto, BookingScope, BookingTimeChangeDto, NoShowCountDto, Paginated } from "@servo/contracts";
import type { BookingStatus } from "../../domain/enums/booking-status.enum.js";

/** A booking as shown to its participants, before the per-viewer fields are added. */
export type BookingView = Omit<
  BookingDto,
  | "allowedActions"
  | "canReview"
  | "canEditReview"
  | "canReplyToReview"
  | "canChangeTime"
  | "timeChangeActions"
  | "timeChange"
  | "cancelIsLate"
  | "customerLateCancellations"
  | "canDisputeNoShow"
  | "customerNoShows"
> & {
  /** The open request for a new time; whether it's still possible depends on the clock. */
  timeChange: Omit<BookingTimeChangeDto, "stillPossible"> | null;
  /** The customer's late cancellations; only the provider is shown it. */
  customerLateCancellations: number;
  /** The customer's no-shows; only the provider is shown them. */
  customerNoShows: NoShowCountDto;
};

export interface BookingFilters {
  status?: BookingStatus;
  scope: BookingScope;
  page: number;
  limit: number;
}

export interface BookingQueryService {
  getById(id: string): Promise<BookingView | null>;
  listForCustomer(customerId: string, filters: BookingFilters): Promise<Paginated<BookingView>>;
  listForProvider(providerId: string, filters: BookingFilters): Promise<Paginated<BookingView>>;
}
