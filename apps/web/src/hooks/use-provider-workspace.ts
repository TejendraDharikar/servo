"use client";

import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import type {
  CreateServiceRequest,
  ProviderDetailDto,
  ServiceDto,
  UpdateProviderProfileRequest,
  UpdateServiceRequest,
} from "@servo/contracts";
import { apiFetch } from "@/lib/api-client";

export const myProviderProfileKey = ["provider", "me"] as const;

/** Public catalog data that changes when a provider edits their listing. */
function invalidateCatalog(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: myProviderProfileKey }),
    queryClient.invalidateQueries({ queryKey: ["services"] }),
    queryClient.invalidateQueries({ queryKey: ["providers"] }),
    queryClient.invalidateQueries({ queryKey: ["categories"] }),
  ]);
}

/** The signed-in provider's own profile, including deactivated services. */
export function useMyProviderProfile(enabled = true) {
  return useQuery({
    queryKey: myProviderProfileKey,
    queryFn: () => apiFetch<ProviderDetailDto>("/providers/me"),
    enabled,
  });
}

export function useUpdateMyProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes: UpdateProviderProfileRequest) =>
      apiFetch<ProviderDetailDto>("/providers/me", { method: "PATCH", body: JSON.stringify(changes) }),
    onSuccess: (profile) => {
      queryClient.setQueryData(myProviderProfileKey, profile);
      return invalidateCatalog(queryClient);
    },
  });
}

export function useCreateService() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateServiceRequest) =>
      apiFetch<ServiceDto>("/services", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: () => invalidateCatalog(queryClient),
  });
}

export function useUpdateService() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...changes }: UpdateServiceRequest & { id: string }) =>
      apiFetch<ServiceDto>(`/services/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(changes),
      }),
    onSuccess: () => invalidateCatalog(queryClient),
  });
}

export function useDeleteService() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch<void>(`/services/${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: () => invalidateCatalog(queryClient),
  });
}
