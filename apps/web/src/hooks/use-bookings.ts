"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  BookingAction,
  BookingDto,
  CreateBookingRequest,
  ListBookingsQuery,
  Paginated,
} from "@servo/contracts";
import { apiFetch, toQueryString } from "@/lib/api-client";

const bookingsKey = ["bookings"] as const;

export function useBookings(query: ListBookingsQuery, enabled = true) {
  return useQuery({
    queryKey: [...bookingsKey, "list", query],
    queryFn: () => apiFetch<Paginated<BookingDto>>(`/bookings${toQueryString(query)}`),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useBooking(id: string, enabled = true) {
  return useQuery({
    queryKey: [...bookingsKey, "detail", id],
    queryFn: () => apiFetch<BookingDto>(`/bookings/${encodeURIComponent(id)}`),
    enabled,
  });
}

export function useCreateBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateBookingRequest) =>
      apiFetch<BookingDto>("/bookings", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: (booking) => {
      queryClient.setQueryData([...bookingsKey, "detail", booking.id], booking);
      return queryClient.invalidateQueries({ queryKey: [...bookingsKey, "list"] });
    },
  });
}

export function useBookingAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: BookingAction }) =>
      apiFetch<BookingDto>(`/bookings/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ action }),
      }),
    onSuccess: (booking, { action }) => {
      queryClient.setQueryData([...bookingsKey, "detail", booking.id], booking);
      const invalidations = [queryClient.invalidateQueries({ queryKey: [...bookingsKey, "list"] })];
      // Completing a job changes the provider's public stats.
      if (action === "complete") {
        invalidations.push(
          queryClient.invalidateQueries({ queryKey: ["provider", "me"] }),
          queryClient.invalidateQueries({ queryKey: ["providers"] }),
        );
      }
      return Promise.all(invalidations);
    },
    // Someone else may have changed it first: show the latest state.
    onError: (_error, { id }) => queryClient.invalidateQueries({ queryKey: [...bookingsKey, "detail", id] }),
  });
}
