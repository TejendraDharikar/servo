import type {
  HostListingDto,
  HostProfileDto,
  Paginated,
  RentalDto,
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
export type RentalView = Omit<RentalDto, "viewerRole" | "allowedActions" | "address" | "host" | "renter"> & {
  address: string;
  host: { id: string; userId: string; name: string; phone: string | null };
  renter: { id: string; name: string; phone: string | null };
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
}
