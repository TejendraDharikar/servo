import type { RoomListing } from "../../domain/entities/room-listing.entity.js";
import type { RentalRequest, RequestableListing } from "../../domain/entities/rental-request.entity.js";
import type { RentalStatus } from "../../domain/enums/rental.enum.js";
import type { StayReview } from "../../domain/entities/stay-review.entity.js";
import type { ListingReport } from "../../domain/entities/listing-report.entity.js";

export interface HostProfileRecord {
  id: string;
  userId: string;
  about: string;
  isVerified: boolean;
  /** Set while an admin has suspended this person's hosting. */
  suspendedAt: Date | null;
}

export interface HostRepository {
  findByUserId(userId: string): Promise<HostProfileRecord | null>;
  /** Creates or updates the user's host profile and stores their phone number on the account. */
  upsert(userId: string, profile: { about: string; phone: string }): Promise<HostProfileRecord>;
}

export interface ListingRepository {
  findById(id: string): Promise<RoomListing | null>;
  /** The listing plus its host's user id, for checking a new request. */
  findRequestable(id: string): Promise<RequestableListing | null>;
  create(listing: RoomListing): Promise<void>;
  save(listing: RoomListing): Promise<void>;
  hasRentals(id: string): Promise<boolean>;
  delete(id: string): Promise<void>;
}

/** "unavailable": another accepted or active stay already holds some of these nights. */
export type RentalCreateResult = "saved" | "unavailable";
/** "stale": someone changed the status first. */
export type RentalSaveResult = "saved" | "stale" | "unavailable";

export interface RentalRepository {
  findById(id: string): Promise<RentalRequest | null>;
  /** Refuses dates that overlap a stay the host has already accepted. */
  create(rental: RentalRequest): Promise<RentalCreateResult>;
  /**
   * Saves a status change only if the stored status is still `expectedStatus`. Accepting
   * also checks, with the listing locked, that no other accepted stay overlaps, so two
   * requests for the same nights can't both be accepted.
   */
  saveStatusChange(rental: RentalRequest, expectedStatus: RentalStatus): Promise<RentalSaveResult>;
}

export interface StayReviewRepository {
  /**
   * Saves a review. If the other side has already reviewed, both are published now.
   * Returns false if this side already reviewed the stay.
   */
  create(review: StayReview): Promise<boolean>;
}

export interface ListingReportRepository {
  /**
   * Saves a report. `created` is false if this person already reported the room.
   * `openReports` counts the room's open reports, including this one.
   */
  create(report: ListingReport): Promise<{ created: boolean; openReports: number }>;
  hasReported(listingId: string, reporterId: string): Promise<boolean>;
}
