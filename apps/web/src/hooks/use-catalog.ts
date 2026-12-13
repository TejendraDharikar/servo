"use client";

import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { ListProvidersQuery, ListServicesQuery } from "@servo/contracts";
import { catalogApi } from "@/lib/catalog-api";

const PAGE_SIZE = 12;

export function useCategories() {
  return useQuery({
    queryKey: ["categories"],
    queryFn: () => catalogApi.listCategories(),
    staleTime: 10 * 60 * 1000,
  });
}

/** Services matching `filters`, loaded a page at a time ("Load more"). */
export function useInfiniteServices(filters: Omit<ListServicesQuery, "page" | "limit">) {
  return useInfiniteQuery({
    queryKey: ["services", filters],
    queryFn: ({ pageParam }) => catalogApi.listServices({ ...filters, page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    placeholderData: keepPreviousData,
  });
}

/** Providers matching `filters`, loaded a page at a time ("Load more"). */
export function useInfiniteProviders(filters: Omit<ListProvidersQuery, "page" | "limit">) {
  return useInfiniteQuery({
    queryKey: ["providers", filters],
    queryFn: ({ pageParam }) => catalogApi.listProviders({ ...filters, page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    placeholderData: keepPreviousData,
  });
}

/**
 * A provider's reviews after the first `pageSize` (which the profile page renders on the server),
 * loaded a page at a time. Fetches nothing until `enabled`.
 */
export function useMoreProviderReviews(providerId: string, pageSize: number, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ["providers", providerId, "reviews", pageSize],
    queryFn: ({ pageParam }) => catalogApi.listProviderReviews(providerId, { page: pageParam, limit: pageSize }),
    initialPageParam: 2,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    enabled,
  });
}
