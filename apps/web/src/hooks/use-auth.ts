"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AuthResponse, AuthUser, LoginRequest, RegisterRequest } from "@servo/contracts";
import { ApiError, apiFetch } from "@/lib/api-client";

export const currentUserQueryKey = ["auth", "me"] as const;

/** The signed-in user, or null when signed out. */
export function useCurrentUser() {
  return useQuery({
    queryKey: currentUserQueryKey,
    queryFn: async (): Promise<AuthUser | null> => {
      try {
        const { user } = await apiFetch<AuthResponse>("/auth/me");
        return user;
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: LoginRequest) =>
      apiFetch<AuthResponse>("/auth/login", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: ({ user }) => queryClient.setQueryData(currentUserQueryKey, user),
  });
}

export function useRegister() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: RegisterRequest) =>
      apiFetch<AuthResponse>("/auth/register", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: ({ user }) => queryClient.setQueryData(currentUserQueryKey, user),
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch<void>("/auth/logout", { method: "POST" }),
    onSuccess: () => {
      queryClient.setQueryData(currentUserQueryKey, null);
      queryClient.invalidateQueries();
    },
  });
}
