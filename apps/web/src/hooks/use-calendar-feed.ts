"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CalendarFeedDto, ChangeCalendarFeedRequest } from "@servo/contracts";
import { apiFetch } from "@/lib/api-client";

const feedKey = ["calendar-feed"] as const;

/** The signed-in person's private calendar link, if they turned it on. */
export function useCalendarFeed() {
  return useQuery({
    queryKey: feedKey,
    queryFn: () => apiFetch<CalendarFeedDto>("/calendar/feed"),
  });
}

/** Turns the link on, swaps it for a new one, or turns it off. */
export function useChangeCalendarFeed() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ChangeCalendarFeedRequest) =>
      apiFetch<CalendarFeedDto>("/calendar/feed", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: (feed) => queryClient.setQueryData(feedKey, feed),
  });
}
