import type { Paginated, RoomListingDto, RoomReviewDto } from "@servo/contracts";
import { randomUUID } from "node:crypto";
import type {
  HostRepository,
  ListingReportRepository,
  ListingRepository,
} from "../../ports/rental-repositories.port.js";
import type { ListingFilters, RentalQueryService } from "../../ports/rental-query.port.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";
import { ConflictError } from "../../../domain/errors/conflict.error.js";
import {
  ListingReport,
  REPORTS_NEEDING_ATTENTION,
  type ReportReason,
} from "../../../domain/entities/listing-report.entity.js";

export class SearchListings {
  constructor(private readonly queries: RentalQueryService) {}

  execute(filters: ListingFilters): Promise<Paginated<RoomListingDto>> {
    return this.queries.searchListings(filters);
  }
}

export class GetListing {
  constructor(
    private readonly hosts: HostRepository,
    private readonly queries: RentalQueryService,
    private readonly reports: ListingReportRepository,
  ) {}

  /** Hidden and taken-down rooms are visible only to their host. */
  async execute({ listingId, userId }: { listingId: string; userId?: string }): Promise<RoomListingDto> {
    const listing = await this.queries.getListing(listingId);
    if (!listing) throw new NotFoundError("Room");
    if (!listing.isActive || listing.takenDown) {
      const host = userId ? await this.hosts.findByUserId(userId) : null;
      if (host?.id !== listing.host.id) throw new NotFoundError("Room");
    }
    if (!userId) return listing;
    return { ...listing, reportedByMe: await this.reports.hasReported(listing.id, userId) };
  }
}

export class ListRoomReviews {
  constructor(private readonly queries: RentalQueryService) {}

  async execute({ listingId, page, limit }: { listingId: string; page: number; limit: number }): Promise<Paginated<RoomReviewDto>> {
    const reviews = await this.queries.listRoomReviews(listingId, { page, limit });
    if (!reviews) throw new NotFoundError("Room");
    return reviews;
  }
}

export class ReportListing {
  constructor(
    private readonly listings: ListingRepository,
    private readonly reports: ListingReportRepository,
  ) {}

  /** `needsAttention` is true once several people have open reports on the room. */
  async execute({
    userId,
    listingId,
    reason,
    details,
  }: {
    userId: string;
    listingId: string;
    reason: ReportReason;
    details?: string | null;
  }): Promise<{ openReports: number; needsAttention: boolean }> {
    const listing = await this.listings.findRequestable(listingId);
    // Hidden rooms are "not found" to everyone but their host, who can't report them anyway.
    if (!listing || !listing.isActive || listing.takenDown) throw new NotFoundError("Room");

    const report = ListingReport.file({ id: randomUUID(), listing, reporterId: userId, reason, details });
    const { created, openReports } = await this.reports.create(report);
    if (!created) throw new ConflictError("You've already reported this room. We'll look into it.");
    return { openReports, needsAttention: openReports >= REPORTS_NEEDING_ATTENTION };
  }
}
