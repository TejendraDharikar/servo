"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { MessageDto, MessageThreadDto, SendMessageRequest, UnreadMessagesDto } from "@servo/contracts";
import { apiFetch } from "@/lib/api-client";

export type ThreadKind = "booking" | "stay";

const messagesKey = ["messages"] as const;
const unreadKey = [...messagesKey, "unread"] as const;
const threadPath = (kind: ThreadKind, id: string) =>
  `/${kind === "booking" ? "bookings" : "rentals"}/${encodeURIComponent(id)}/messages`;

/**
 * One booking's or stay's messages, checked every 10 seconds while the page is in view.
 * `status` is part of the key, so the thread reloads (and may close) when the status changes.
 */
export function useThread(kind: ThreadKind, id: string, status: string) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: [...messagesKey, kind, id, status],
    queryFn: async () => {
      const thread = await apiFetch<MessageThreadDto>(threadPath(kind, id));
      // Messages come back as they were before this read: if any of theirs were unread, this read
      // just marked them, so the counts elsewhere should catch up. Otherwise the counts are unchanged.
      if (thread.messages.some((message) => !message.mine && !message.readAt)) {
        void queryClient.invalidateQueries({ queryKey: unreadKey });
      }
      return thread;
    },
    refetchInterval: 10_000,
  });
}

export function useSendMessage(kind: ThreadKind, id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SendMessageRequest) =>
      apiFetch<MessageDto>(threadPath(kind, id), { method: "POST", body: JSON.stringify(input) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [...messagesKey, kind, id] }),
  });
}

/** Unread messages to the signed-in user, by booking and stay; checked every 30 seconds. */
export function useUnreadMessages(enabled = true) {
  return useQuery({
    queryKey: unreadKey,
    queryFn: () => apiFetch<UnreadMessagesDto>("/messages/unread"),
    enabled,
    refetchInterval: 30_000,
  });
}
