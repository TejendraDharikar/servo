import type {
  AdminCategoriesDto,
  AdminCategoryDto,
  AdminHostDetailDto,
  AdminHostDto,
  AdminHostFilter,
  AdminProviderDetailDto,
  AdminProviderDto,
  AdminProviderFilter,
  AdminRoomDto,
  AdminSummaryDto,
  Paginated,
  ReportQueueFilter,
  ReportedRoomDto,
} from "@servo/contracts";

/** Read side of the admin area. Returns ready-to-serve DTOs, including private details. */
export interface AdminQueryService {
  getSummary(): Promise<AdminSummaryDto>;
  /** Every category, hidden ones included, with service counts and recent changes. */
  listCategories(): Promise<AdminCategoriesDto>;
  getCategory(id: string): Promise<AdminCategoryDto | null>;
  /** "open": rooms with open reports, most reported first. "all": every reported room, newest report first. */
  listReportedRooms(filter: ReportQueueFilter, page: { page: number; limit: number }): Promise<Paginated<ReportedRoomDto>>;
  getRoom(listingId: string): Promise<AdminRoomDto | null>;
  listHosts(
    filter: AdminHostFilter,
    query: string | undefined,
    page: { page: number; limit: number },
  ): Promise<Paginated<AdminHostDto>>;
  getHost(hostId: string): Promise<AdminHostDetailDto | null>;
  listProviders(
    filter: AdminProviderFilter,
    query: string | undefined,
    page: { page: number; limit: number },
  ): Promise<Paginated<AdminProviderDto>>;
  getProvider(providerId: string): Promise<AdminProviderDetailDto | null>;
}

export interface ModeratedRoom {
  id: string;
  hostId: string;
  hostUserId: string;
  suspendedAt: Date | null;
  openReports: number;
}

export interface ModeratedHost {
  id: string;
  userId: string;
  isVerified: boolean;
  suspendedAt: Date | null;
}

export interface ModeratedProvider {
  id: string;
  userId: string;
  isVerified: boolean;
}

/**
 * Admin changes. Each runs in one transaction with its audit row, and only applies if the
 * state is still what the admin saw: false means someone else changed it first.
 */
export interface ModerationRepository {
  findRoom(listingId: string): Promise<ModeratedRoom | null>;
  findHost(hostId: string): Promise<ModeratedHost | null>;
  findProvider(providerId: string): Promise<ModeratedProvider | null>;
  /** Takes the room down, resolves its open reports and cancels its pending requests. */
  suspendRoom(input: { listingId: string; adminId: string; reason: string }): Promise<boolean>;
  restoreRoom(input: { listingId: string; adminId: string; note: string | null }): Promise<boolean>;
  /** Dismisses the room's open reports. False if there were none. */
  dismissReports(input: { listingId: string; adminId: string; note: string | null }): Promise<boolean>;
  setHostVerified(input: { hostId: string; adminId: string; verified: boolean; note: string | null }): Promise<boolean>;
  setProviderVerified(input: { providerId: string; adminId: string; verified: boolean; note: string | null }): Promise<boolean>;
  /** Suspends hosting: hides all their rooms, resolves their open reports and cancels pending requests. */
  suspendHost(input: { hostId: string; adminId: string; reason: string }): Promise<boolean>;
  restoreHost(input: { hostId: string; adminId: string; note: string | null }): Promise<boolean>;
}
