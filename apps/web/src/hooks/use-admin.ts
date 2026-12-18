"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
  CreateCategoryRequest,
  Paginated,
  ReportQueueFilter,
  ReportedRoomDto,
  UpdateCategoryRequest,
} from "@servo/contracts";
import { apiFetch, toQueryString } from "@/lib/api-client";
import { refreshCategories } from "@/lib/catalog-cache";

const keys = {
  all: ["admin"] as const,
  summary: ["admin", "summary"] as const,
  reports: (filter: ReportQueueFilter, page: number) => ["admin", "reports", filter, page] as const,
  room: (id: string) => ["admin", "rooms", id] as const,
  hosts: (filter: AdminHostFilter, query: string, page: number) => ["admin", "hosts", filter, query, page] as const,
  host: (id: string) => ["admin", "hosts", "detail", id] as const,
  providers: (filter: AdminProviderFilter, query: string, page: number) => ["admin", "providers", filter, query, page] as const,
  provider: (id: string) => ["admin", "providers", "detail", id] as const,
  categories: ["admin", "categories"] as const,
};

export function useAdminSummary(enabled = true) {
  return useQuery({ queryKey: keys.summary, queryFn: () => apiFetch<AdminSummaryDto>("/admin/summary"), enabled });
}

export function useReportedRooms(filter: ReportQueueFilter, page: number, enabled = true) {
  return useQuery({
    queryKey: keys.reports(filter, page),
    queryFn: () => apiFetch<Paginated<ReportedRoomDto>>(`/admin/reports${toQueryString({ filter, page, limit: 20 })}`),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useAdminRoom(id: string, enabled = true) {
  return useQuery({
    queryKey: keys.room(id),
    queryFn: () => apiFetch<AdminRoomDto>(`/admin/rooms/${encodeURIComponent(id)}`),
    enabled,
  });
}

export function useAdminHosts(filter: AdminHostFilter, query: string, page: number, enabled = true) {
  return useQuery({
    queryKey: keys.hosts(filter, query, page),
    queryFn: () =>
      apiFetch<Paginated<AdminHostDto>>(`/admin/hosts${toQueryString({ filter, query: query || undefined, page, limit: 20 })}`),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useAdminHost(id: string, enabled = true) {
  return useQuery({
    queryKey: keys.host(id),
    queryFn: () => apiFetch<AdminHostDetailDto>(`/admin/hosts/${encodeURIComponent(id)}`),
    enabled,
  });
}

export function useAdminProviders(filter: AdminProviderFilter, query: string, page: number, enabled = true) {
  return useQuery({
    queryKey: keys.providers(filter, query, page),
    queryFn: () =>
      apiFetch<Paginated<AdminProviderDto>>(
        `/admin/providers${toQueryString({ filter, query: query || undefined, page, limit: 20 })}`,
      ),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useAdminProvider(id: string, enabled = true) {
  return useQuery({
    queryKey: keys.provider(id),
    queryFn: () => apiFetch<AdminProviderDetailDto>(`/admin/providers/${encodeURIComponent(id)}`),
    enabled,
  });
}

export type RoomModeration = "suspend" | "restore" | "dismiss-reports";
export type HostModeration = "verify" | "unverify" | "suspend" | "restore";
export type ProviderModeration = "verify" | "unverify";
/** `text` is the reason for suspend (shown to the host), otherwise an optional note. */
type ModerationInput<A> = { action: A; text: string };

function body(action: string, text: string) {
  return JSON.stringify(action === "suspend" ? { reason: text } : { note: text || null });
}

/** Every moderation changes counts and lists across the admin area, so refresh all of it. */
export function useModerateRoom(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ action, text }: ModerationInput<RoomModeration>) =>
      apiFetch<AdminRoomDto>(`/admin/rooms/${encodeURIComponent(id)}/${action}`, { method: "POST", body: body(action, text) }),
    onSuccess: (room) => {
      queryClient.setQueryData(keys.room(id), room);
      void queryClient.invalidateQueries({ queryKey: keys.all });
      void queryClient.invalidateQueries({ queryKey: ["rooms"] });
    },
  });
}

export function useModerateHost(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ action, text }: ModerationInput<HostModeration>) =>
      apiFetch<AdminHostDetailDto>(`/admin/hosts/${encodeURIComponent(id)}/${action}`, { method: "POST", body: body(action, text) }),
    onSuccess: (host) => {
      queryClient.setQueryData(keys.host(id), host);
      void queryClient.invalidateQueries({ queryKey: keys.all });
      void queryClient.invalidateQueries({ queryKey: ["rooms"] });
    },
  });
}

export function useModerateProvider(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ action, text }: ModerationInput<ProviderModeration>) =>
      apiFetch<AdminProviderDetailDto>(`/admin/providers/${encodeURIComponent(id)}/${action}`, {
        method: "POST",
        body: body(action, text),
      }),
    onSuccess: (provider) => {
      queryClient.setQueryData(keys.provider(id), provider);
      void queryClient.invalidateQueries({ queryKey: keys.all });
      // The badge shows on public provider and service pages.
      void queryClient.invalidateQueries({ queryKey: ["providers"] });
      void queryClient.invalidateQueries({ queryKey: ["services"] });
    },
  });
}

// ---------- Categories ----------

export function useAdminCategories(enabled = true) {
  return useQuery({
    queryKey: keys.categories,
    queryFn: () => apiFetch<AdminCategoriesDto>("/admin/categories"),
    enabled,
  });
}

/**
 * After any category change: refetch the admin list (with its history) and the public list,
 * and drop the home page's cached copy so it shows the change at once.
 */
function useCategoryChange<TInput, TResult>(request: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: async () => {
      await refreshCategories().catch(() => undefined);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.categories }),
        queryClient.invalidateQueries({ queryKey: ["categories"] }),
      ]);
    },
    // Someone else may have changed it: show what's saved now.
    onError: () => queryClient.invalidateQueries({ queryKey: keys.categories }),
  });
}

const categoryPath = (id: string) => `/admin/categories/${encodeURIComponent(id)}`;

export function useCreateCategory() {
  return useCategoryChange((input: CreateCategoryRequest) =>
    apiFetch<AdminCategoryDto>("/admin/categories", { method: "POST", body: JSON.stringify(input) }),
  );
}

export function useUpdateCategory() {
  return useCategoryChange(({ id, ...changes }: UpdateCategoryRequest & { id: string }) =>
    apiFetch<AdminCategoryDto>(categoryPath(id), { method: "PATCH", body: JSON.stringify(changes) }),
  );
}

export function useDeleteCategory() {
  return useCategoryChange((id: string) => apiFetch<{ deleted: true }>(categoryPath(id), { method: "DELETE" }));
}

export function useReorderCategories() {
  return useCategoryChange((ids: string[]) =>
    apiFetch<AdminCategoriesDto>("/admin/categories/order", { method: "PUT", body: JSON.stringify({ ids }) }),
  );
}
