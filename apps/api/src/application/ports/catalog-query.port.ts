import type {
  CategoryDto,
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

/** Read-side queries for the public catalog. Returns ready-to-serve DTOs. */
export interface CatalogQueryService {
  listCategories(): Promise<CategoryDto[]>;
  listServices(filters: ServiceFilters): Promise<Paginated<ServiceDto>>;
  /** Returns inactive services only when includeInactive is set. */
  getService(id: string, options?: { includeInactive?: boolean }): Promise<ServiceDto | null>;
  listProviders(filters: ProviderFilters): Promise<Paginated<ProviderSummaryDto>>;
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
