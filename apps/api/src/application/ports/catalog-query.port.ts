import type {
  CategoryDto,
  DayHoursDto,
  HighlightsDto,
  SitemapDto,
  ListProvidersQuery,
  ListServicesQuery,
  Paginated,
  ProviderDetailDto,
  ProviderReviewDto,
  ProviderSummaryDto,
  ServiceDto,
} from "@servo/contracts";

export type ServiceFilters = Omit<ListServicesQuery, "page" | "limit"> & {
  page: number;
  limit: number;
};

export type ProviderFilters = Omit<ListProvidersQuery, "page" | "limit"> & {
  page: number;
  limit: number;
};

/** A pro matching search, with the services that count for it, for searching by free time. */
export interface ProviderCandidate {
  provider: ProviderSummaryDto;
  services: { id: string; providerId: string; durationMinutes: number; hours: DayHoursDto[] | null }[];
}

/** Read-side queries for the public catalog. Returns ready-to-serve DTOs. */
export interface CatalogQueryService {
  listCategories(): Promise<CategoryDto[]>;
  listServices(filters: ServiceFilters): Promise<Paginated<ServiceDto>>;
  /**
   * Every service matching `filters` (but not the dates, which need the schedules), in the
   * order asked for ("soonest" falls back to rating), up to `max`: for searching by free time.
   */
  listServiceCandidates(filters: ServiceFilters, max: number): Promise<ServiceDto[]>;
  /** Returns inactive services only when includeInactive is set. */
  getService(id: string, options?: { includeInactive?: boolean }): Promise<ServiceDto | null>;
  listProviders(filters: ProviderFilters): Promise<Paginated<ProviderSummaryDto>>;
  /** Like listServiceCandidates, for pros: each with their active services that match the filters. */
  listProviderCandidates(filters: ProviderFilters, max: number): Promise<ProviderCandidate[]>;
  /** includeInactive also lists the provider's deactivated services (for their own dashboard). */
  getProvider(id: string, options?: { includeInactive?: boolean }): Promise<ProviderDetailDto | null>;
  /** Newest first. Null if the provider doesn't exist. */
  listProviderReviews(
    providerId: string,
    page: { page: number; limit: number },
  ): Promise<Paginated<ProviderReviewDto> | null>;
  /** Platform-wide numbers and a few recent good reviews, all from real rows. */
  getHighlights(reviewsLimit: number): Promise<HighlightsDto>;
  /** Public pro profiles and rooms, most recently changed first, at most `limit` of each. */
  getSitemap(limit: number): Promise<SitemapDto>;
}
