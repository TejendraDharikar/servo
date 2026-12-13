import type { Paginated, RoomListingDto, RoomReviewDto } from "@servo/contracts";
import type { HostRepository } from "../../ports/rental-repositories.port.js";
import type { ListingFilters, RentalQueryService } from "../../ports/rental-query.port.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";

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
  ) {}

  /** Hidden rooms are visible only to their host. */
  async execute({ listingId, userId }: { listingId: string; userId?: string }): Promise<RoomListingDto> {
    const listing = await this.queries.getListing(listingId);
    if (!listing) throw new NotFoundError("Room");
    if (!listing.isActive) {
      const host = userId ? await this.hosts.findByUserId(userId) : null;
      if (host?.id !== listing.host.id) throw new NotFoundError("Room");
    }
    return listing;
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
