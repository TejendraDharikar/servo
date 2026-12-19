"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SavedDto, SavedIdsDto } from "@servo/contracts";
import { apiFetch } from "@/lib/api-client";

export type SavedKind = keyof SavedIdsDto;

const idsKey = ["saved", "ids"] as const;
const listKey = ["saved", "list"] as const;

/** What the signed-in person has saved, for the hearts. Off while signed out. */
export function useSavedIds(enabled: boolean) {
  return useQuery({
    queryKey: idsKey,
    queryFn: () => apiFetch<SavedIdsDto>("/saved/ids"),
    enabled,
    staleTime: 60_000,
  });
}

/** The Saved page: the pros and rooms themselves. */
export function useSaved(enabled: boolean) {
  return useQuery({ queryKey: listKey, queryFn: () => apiFetch<SavedDto>("/saved"), enabled });
}

/** Saves or unsaves one pro or room. The heart changes at once and changes back if it fails. */
export function useToggleSaved() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, id, saved }: { kind: SavedKind; id: string; saved: boolean }) =>
      apiFetch<SavedIdsDto>(`/saved/${kind}/${encodeURIComponent(id)}`, { method: saved ? "PUT" : "DELETE" }),
    onMutate: async ({ kind, id, saved }) => {
      await queryClient.cancelQueries({ queryKey: idsKey });
      const before = queryClient.getQueryData<SavedIdsDto>(idsKey);
      if (before) {
        const others = before[kind].filter((x) => x !== id);
        queryClient.setQueryData<SavedIdsDto>(idsKey, { ...before, [kind]: saved ? [id, ...others] : others });
      }
      return { before };
    },
    onError: (_error, _vars, context) => {
      if (context?.before) queryClient.setQueryData(idsKey, context.before);
    },
    onSuccess: (ids) => queryClient.setQueryData(idsKey, ids),
    onSettled: () => queryClient.invalidateQueries({ queryKey: listKey }),
  });
}
