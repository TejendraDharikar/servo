"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AuthResponse,
  AuthUser,
  ForgotPasswordRequest,
  LoginRequest,
  RegisterRequest,
  ResetPasswordRequest,
} from "@servo/contracts";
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

export function useUpdateAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; phone: string }) =>
      apiFetch<AuthResponse>("/auth/me", { method: "PATCH", body: JSON.stringify(input) }),
    onSuccess: ({ user }) => {
      queryClient.setQueryData(currentUserQueryKey, user);
      // Names and phone numbers show on bookings, stays and profiles.
      void queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] !== currentUserQueryKey[0] });
    },
  });
}

/** Signs out every other device; this one gets a new session. */
export function useChangePassword() {
  return useMutation({
    mutationFn: (input: { currentPassword: string; newPassword: string }) =>
      apiFetch<AuthResponse>("/auth/password", { method: "POST", body: JSON.stringify(input) }),
  });
}

/** Always succeeds for a well-formed email: the answer doesn't say whether an account uses it. */
export function useForgotPassword() {
  return useMutation({
    mutationFn: (input: ForgotPasswordRequest) =>
      apiFetch<void>("/auth/password/forgot", { method: "POST", body: JSON.stringify(input) }),
  });
}

/** Sets a new password from an emailed link and signs in; every other device is signed out. */
export function useResetPassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ResetPasswordRequest) =>
      apiFetch<AuthResponse>("/auth/password/reset", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: ({ user }) => {
      // Anything cached may belong to whoever was signed in on this browser before.
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== currentUserQueryKey[0] });
      queryClient.setQueryData(currentUserQueryKey, user);
    },
  });
}

/** Opens a "confirm your email" link. Works signed out too; a signed-in user is refreshed. */
export function useConfirmEmail() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { token: string }) =>
      apiFetch<{ email: string }>("/auth/email/confirm", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: currentUserQueryKey }),
  });
}

/** Emails a new "confirm your email" link to the signed-in user. */
export function useResendEmailConfirmation() {
  return useMutation({
    mutationFn: () => apiFetch<{ email: string }>("/auth/email/resend", { method: "POST" }),
  });
}

/** The caller reloads the app afterwards, which clears everything cached for the old session. */
export function useDeleteAccount() {
  return useMutation({
    mutationFn: (input: { password: string }) =>
      apiFetch<void>("/auth/me", { method: "DELETE", body: JSON.stringify(input) }),
  });
}
