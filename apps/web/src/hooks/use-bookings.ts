"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  BookingAction,
  BookingDto,
  CreateBookingRequest,
  CreateReviewRequest,
  ListBookingsQuery,
  Paginated,
  ReviewReplyRequest,
  ServiceAvailabilityDto,
  TimeChangeAction,
  UpdateReviewRequest,
} from "@servo/contracts";
import { apiFetch, toQueryString } from "@/lib/api-client";
import { refreshProviderPage } from "@/lib/catalog-cache";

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
    mutationFn: ({ id, action, reason }: { id: string; action: BookingAction; reason?: string }) =>
      apiFetch<BookingDto>(`/bookings/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ action, reason }),
      }),
    onSuccess: (booking, { action }) => {
      queryClient.setQueryData([...bookingsKey, "detail", booking.id], booking);
      const invalidations = [queryClient.invalidateQueries({ queryKey: [...bookingsKey, "list"] })];
      // Completing a job, or a customer reporting the provider didn't come, changes the provider's public stats.
      if (action === "complete" || action === "no-show") {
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

/** The other side of a no-show report disputes it, saying why. */
export function useDisputeNoShow() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) =>
      apiFetch<BookingDto>(`/bookings/${encodeURIComponent(id)}/no-show-dispute`, {
        method: "POST",
        body: JSON.stringify({ note }),
      }),
    onSuccess: (booking) => {
      queryClient.setQueryData([...bookingsKey, "detail", booking.id], booking);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: [...bookingsKey, "list"] }),
        queryClient.invalidateQueries({ queryKey: ["providers"] }),
      ]);
    },
    onError: (_error, { id }) => queryClient.invalidateQueries({ queryKey: [...bookingsKey, "detail", id] }),
  });
}

/** Either side stops a repeating job; nothing more is requested. */
export function useStopRepeating() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<BookingDto>(`/bookings/${encodeURIComponent(id)}/stop-repeating`, { method: "POST" }),
    onSuccess: (booking) => {
      queryClient.setQueryData([...bookingsKey, "detail", booking.id], booking);
      return queryClient.invalidateQueries({ queryKey: [...bookingsKey, "list"] });
    },
    onError: (_error, id) => queryClient.invalidateQueries({ queryKey: [...bookingsKey, "detail", id] }),
  });
}

/** Start times this booking can move to on `date` ("YYYY-MM-DD"); off until a date is chosen. */
export function useBookingAvailability(bookingId: string, date: string) {
  return useQuery({
    queryKey: [...bookingsKey, "detail", bookingId, "availability", date],
    queryFn: () =>
      apiFetch<ServiceAvailabilityDto>(
        `/bookings/${encodeURIComponent(bookingId)}/availability${toQueryString({ date })}`,
      ),
    enabled: /^\d{4}-\d{2}-\d{2}$/.test(date),
    // Times get taken; don't offer stale ones for long.
    staleTime: 30_000,
  });
}

/**
 * After a booking's time changes (or a request for one is answered): show the saved booking,
 * and refetch lists and anyone's time pickers, since a held job may have moved.
 */
function useTimeChangeMutation<TInput extends { id: string }>(request: (input: TInput) => Promise<BookingDto>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: (booking) => {
      queryClient.setQueryData([...bookingsKey, "detail", booking.id], booking);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: [...bookingsKey, "list"] }),
        queryClient.invalidateQueries({ queryKey: [...bookingsKey, "detail", booking.id, "availability"] }),
        queryClient.invalidateQueries({
          predicate: (query) => query.queryKey[0] === "services" && query.queryKey[2] === "availability",
        }),
      ]);
    },
    // The other side may have answered or changed it first: show the latest state.
    onError: (_error, { id }) => queryClient.invalidateQueries({ queryKey: [...bookingsKey, "detail", id], exact: true }),
  });
}

/** Asks for a new time; the customer of a pending request moves it at once. */
export function useChangeBookingTime() {
  return useTimeChangeMutation(({ id, scheduledAt }: { id: string; scheduledAt: string }) =>
    apiFetch<BookingDto>(`/bookings/${encodeURIComponent(id)}/time-change`, {
      method: "POST",
      body: JSON.stringify({ scheduledAt }),
    }),
  );
}

/** Accepts, declines or withdraws the open request for a new time. */
export function useDecideTimeChange() {
  return useTimeChangeMutation(({ id, action }: { id: string; action: TimeChangeAction }) =>
    apiFetch<BookingDto>(`/bookings/${encodeURIComponent(id)}/time-change`, {
      method: "PATCH",
      body: JSON.stringify({ action }),
    }),
  );
}

export function useCreateReview(bookingId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateReviewRequest) =>
      apiFetch<BookingDto>(`/bookings/${encodeURIComponent(bookingId)}/review`, {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: async (booking) => {
      // Refresh the provider's public page before showing the review as posted, so
      // leaving this page right away can't cancel the refresh. A failure only means
      // the page catches up within 60 s.
      await refreshProviderPage(booking.provider.id).catch(() => undefined);
      queryClient.setQueryData([...bookingsKey, "detail", booking.id], booking);
      // The provider's rating and review count changed too.
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: [...bookingsKey, "list"] }),
        queryClient.invalidateQueries({ queryKey: ["providers"] }),
        queryClient.invalidateQueries({ queryKey: ["services"] }),
      ]);
    },
    // Already reviewed (e.g. in another tab): show what was saved.
    onError: () => queryClient.invalidateQueries({ queryKey: [...bookingsKey, "detail", bookingId] }),
  });
}

/**
 * After a review is edited, deleted or replied to: refresh the provider's public page first
 * (so leaving right away can't cancel it), show the saved booking, and refetch anything that
 * shows the review or the provider's rating.
 */
function useReviewChange<TInput>(bookingId: string, request: (input: TInput) => Promise<BookingDto>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: async (booking) => {
      await refreshProviderPage(booking.provider.id).catch(() => undefined);
      queryClient.setQueryData([...bookingsKey, "detail", booking.id], booking);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: [...bookingsKey, "list"] }),
        queryClient.invalidateQueries({ queryKey: ["providers"] }),
        queryClient.invalidateQueries({ queryKey: ["services"] }),
      ]);
    },
    // Changed or deleted elsewhere (e.g. in another tab): show what's saved now.
    onError: () => queryClient.invalidateQueries({ queryKey: [...bookingsKey, "detail", bookingId] }),
  });
}

const reviewPath = (bookingId: string) => `/bookings/${encodeURIComponent(bookingId)}/review`;

export function useUpdateReview(bookingId: string) {
  return useReviewChange(bookingId, (input: UpdateReviewRequest) =>
    apiFetch<BookingDto>(reviewPath(bookingId), { method: "PATCH", body: JSON.stringify(input) }),
  );
}

export function useDeleteReview(bookingId: string) {
  return useReviewChange(bookingId, () => apiFetch<BookingDto>(reviewPath(bookingId), { method: "DELETE" }));
}

export function useReplyToReview(bookingId: string) {
  return useReviewChange(bookingId, (input: ReviewReplyRequest) =>
    apiFetch<BookingDto>(`${reviewPath(bookingId)}/reply`, { method: "PUT", body: JSON.stringify(input) }),
  );
}

export function useRemoveReviewReply(bookingId: string) {
  return useReviewChange(bookingId, () => apiFetch<BookingDto>(`${reviewPath(bookingId)}/reply`, { method: "DELETE" }));
}
