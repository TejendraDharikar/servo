import type {
  HostListingDto,
  HostProfileDto,
  Paginated,
  RentalDto,
  RenterReputationDto,
  RoomReviewDto,
  StayReviewDto,
  RentalScope,
  RoomListingDto,
  SearchListingsQuery,
} from "@servo/contracts";

export type ListingFilters = Omit<SearchListingsQuery, "page" | "limit"> & { page: number; limit: number };

export interface RentalFilters {
  scope: RentalScope;
  page: number;
  limit: number;
}

/**
 * A stay with everything in it, before it is trimmed for the viewer: the address and
 * phone numbers are hidden from the renter until the host accepts (see presentRental).
 */
export type RentalView = Omit<
  RentalDto,
  | "viewerRole"
  | "allowedActions"
  | "address"
  | "host"
  | "renter"
  | "canReview"
  | "myReview"
  | "theirReview"
  | "reviewDeadline"
  | "renterReputation"
> & {
  address: string;
  host: { id: string; userId: string; name: string; phone: string | null };
  renter: { id: string; name: string; phone: string | null };
  /** Both sides' reviews, published or not; presentRental decides who sees what. */
  reviews: { RENTER: StayReviewDto | null; HOST: StayReviewDto | null };
};

/** Read-side queries for rooms and stays. Returns ready-to-serve DTOs. */
export interface RentalQueryService {
  getHostProfile(userId: string): Promise<HostProfileDto | null>;
  /** Active rooms only. */
  searchListings(filters: ListingFilters): Promise<Paginated<RoomListingDto>>;
  /** Includes inactive rooms; callers decide who may see them. */
  getListing(id: string): Promise<RoomListingDto | null>;
  listHostListings(hostId: string): Promise<HostListingDto[]>;
  getHostListing(id: string): Promise<HostListingDto | null>;
  getRental(id: string): Promise<RentalView | null>;
  listForRenter(renterId: string, filters: RentalFilters): Promise<Paginated<RentalView>>;
  listForHost(hostId: string, filters: RentalFilters): Promise<Paginated<RentalView>>;
  /** Published renter reviews of a room, newest first. Null if the room doesn't exist. */
  listRoomReviews(listingId: string, page: { page: number; limit: number }): Promise<Paginated<RoomReviewDto> | null>;
  /** Published host reviews of a renter, and their completed stays. */
  getRenterReputation(renterId: string): Promise<RenterReputationDto>;
}
