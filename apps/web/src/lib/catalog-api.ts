import type {
  CategoryDto,
  HighlightsDto,
  ListProviderReviewsQuery,
  ListProvidersQuery,
  ListServicesQuery,
  Paginated,
  ProviderDetailDto,
  ProviderReviewDto,
  ProviderSummaryDto,
  ServiceDto,
} from "@servo/contracts";
import { apiFetch, toQueryString } from "./api-client";

/** Extra fetch options, e.g. `{ next: { revalidate: 60 } }` from server components. */
type FetchOptions = RequestInit & { next?: { revalidate?: number | false; tags?: string[] } };

export const catalogApi = {
  listCategories: (init?: FetchOptions) => apiFetch<CategoryDto[]>("/categories", init),

  getHighlights: (init?: FetchOptions) => apiFetch<HighlightsDto>("/highlights", init),

  listServices: (query: ListServicesQuery = {}, init?: FetchOptions) =>
    apiFetch<Paginated<ServiceDto>>(`/services${toQueryString(query)}`, init),

  getService: (id: string, init?: FetchOptions) =>
    apiFetch<ServiceDto>(`/services/${encodeURIComponent(id)}`, init),

  listProviders: (query: ListProvidersQuery = {}, init?: FetchOptions) =>
    apiFetch<Paginated<ProviderSummaryDto>>(`/providers${toQueryString(query)}`, init),

  getProvider: (id: string, init?: FetchOptions) =>
    apiFetch<ProviderDetailDto>(`/providers/${encodeURIComponent(id)}`, init),

  listProviderReviews: (id: string, query: ListProviderReviewsQuery = {}, init?: FetchOptions) =>
    apiFetch<Paginated<ProviderReviewDto>>(`/providers/${encodeURIComponent(id)}/reviews${toQueryString(query)}`, init),
};
