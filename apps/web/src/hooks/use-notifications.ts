"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  MarkNotificationsReadRequest,
  NotificationListDto,
  UnreadNotificationsDto,
} from "@servo/contracts";
import { apiFetch, toQueryString } from "@/lib/api-client";

const notificationsKey = ["notifications"] as const;
const PAGE_SIZE = 20;

const listNotifications = (page: number, limit: number) =>
  apiFetch<NotificationListDto>(`/notifications${toQueryString({ page, limit })}`);

/** How many notifications the signed-in user hasn't read; checked every 30 seconds. */
export function useUnreadNotifications(enabled = true) {
  return useQuery({
    queryKey: [...notificationsKey, "unread"],
    queryFn: () => apiFetch<UnreadNotificationsDto>("/notifications/unread-count"),
    enabled,
    refetchInterval: 30_000,
  });
}

/** The newest few, for the bell's panel; loaded while it's open. */
export function useRecentNotifications(enabled: boolean, limit = 10) {
  return useQuery({
    queryKey: [...notificationsKey, "recent", limit],
    queryFn: () => listNotifications(1, limit),
    enabled,
  });
}

/** All of them, newest first, a page at a time ("Load more"). */
export function useInfiniteNotifications(enabled: boolean) {
  return useInfiniteQuery({
    queryKey: [...notificationsKey, "all"],
    queryFn: ({ pageParam }) => listNotifications(pageParam, PAGE_SIZE),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    enabled,
  });
}

/** Marks some (or all) read; the count and lists catch up. */
export function useMarkNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: MarkNotificationsReadRequest) =>
      apiFetch<UnreadNotificationsDto>("/notifications/read", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: (data) => {
      queryClient.setQueryData([...notificationsKey, "unread"], data);
      void queryClient.invalidateQueries({ queryKey: notificationsKey });
    },
  });
}
