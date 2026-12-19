"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  EmailPreferencesDto,
  UnsubscribeLinkDto,
  UnsubscribeRequest,
  UpdateEmailPreferencesRequest,
} from "@servo/contracts";
import { apiFetch, toQueryString } from "@/lib/api-client";

const preferencesKey = ["email-preferences"] as const;

/** The signed-in person's choice of optional emails. */
export function useEmailPreferences() {
  return useQuery({
    queryKey: preferencesKey,
    queryFn: () => apiFetch<EmailPreferencesDto>("/email-preferences"),
  });
}

export function useUpdateEmailPreferences() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes: UpdateEmailPreferencesRequest) =>
      apiFetch<EmailPreferencesDto>("/email-preferences", { method: "PUT", body: JSON.stringify(changes) }),
    onSuccess: (saved) => queryClient.setQueryData(preferencesKey, saved),
  });
}

/** What an emailed unsubscribe link is for. Works signed out. */
export function useUnsubscribeLink(token: string) {
  return useQuery({
    queryKey: ["unsubscribe", token],
    queryFn: () => apiFetch<UnsubscribeLinkDto>(`/email-preferences/unsubscribe${toQueryString({ token })}`),
    enabled: token.length > 0,
    retry: false,
  });
}

/** Unsubscribes from an emailed link, or subscribes again to undo. */
export function useUnsubscribe(token: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UnsubscribeRequest) =>
      apiFetch<UnsubscribeLinkDto>(`/email-preferences/unsubscribe${toQueryString({ token })}`, {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: (link) => {
      queryClient.setQueryData(["unsubscribe", token], link);
      void queryClient.invalidateQueries({ queryKey: preferencesKey });
    },
  });
}
