"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminHostDetailDto,
  AdminHostDto,
  AdminHostFilter,
  AdminRoomDto,
  AdminSummaryDto,
  Paginated,
  ReportQueueFilter,
  ReportedRoomDto,
} from "@servo/contracts";
import { apiFetch, toQueryString } from "@/lib/api-client";

const keys = {
  all: ["admin"] as const,
  summary: ["admin", "summary"] as const,
  reports: (filter: ReportQueueFilter, page: number) => ["admin", "reports", filter, page] as const,
  room: (id: string) => ["admin", "rooms", id] as const,
  hosts: (filter: AdminHostFilter, query: string, page: number) => ["admin", "hosts", filter, query, page] as const,
  host: (id: string) => ["admin", "hosts", "detail", id] as const,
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

export type RoomModeration = "suspend" | "restore" | "dismiss-reports";
export type HostModeration = "verify" | "unverify" | "suspend" | "restore";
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
