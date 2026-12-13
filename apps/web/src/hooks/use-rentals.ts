"use client";

import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  CreateListingRequest,
  CreateRentalRequest,
  CreateStayReviewRequest,
  HostListingDto,
  HostProfileDto,
  ListRentalsQuery,
  Paginated,
  RentalAction,
  RentalDto,
  ReportListingRequest,
  RoomListingDto,
  RoomReviewDto,
  SearchListingsQuery,
  UpdateListingRequest,
  UpsertHostProfileRequest,
} from "@servo/contracts";
import { apiFetch, toQueryString } from "@/lib/api-client";
import { currentUserQueryKey } from "./use-auth";

const PAGE_SIZE = 12;

const keys = {
  hostProfile: ["hosting", "profile"] as const,
  myListings: ["hosting", "listings"] as const,
  myListing: (id: string) => ["hosting", "listings", id] as const,
  rooms: ["rooms"] as const,
  rentals: ["rentals"] as const,
};

// ---------- Public rooms ----------

export function useInfiniteRooms(filters: Omit<SearchListingsQuery, "page" | "limit">) {
  return useInfiniteQuery({
    queryKey: [...keys.rooms, "search", filters],
    queryFn: ({ pageParam }) =>
      apiFetch<Paginated<RoomListingDto>>(`/rooms${toQueryString({ ...filters, page: pageParam, limit: PAGE_SIZE })}`),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    placeholderData: keepPreviousData,
  });
}

export function useRoom(id: string) {
  return useQuery({
    queryKey: [...keys.rooms, "detail", id],
    queryFn: () => apiFetch<RoomListingDto>(`/rooms/${encodeURIComponent(id)}`),
  });
}

export function useRoomReviews(id: string, enabled = true) {
  return useInfiniteQuery({
    queryKey: [...keys.rooms, "reviews", id],
    queryFn: ({ pageParam }) =>
      apiFetch<Paginated<RoomReviewDto>>(`/rooms/${encodeURIComponent(id)}/reviews${toQueryString({ page: pageParam, limit: 5 })}`),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    enabled,
  });
}

export function useReportRoom(id: string) {
  const queryClient = useQueryClient();
  const markReported = () =>
    queryClient.setQueryData<RoomListingDto>([...keys.rooms, "detail", id], (room) =>
      room ? { ...room, reportedByMe: true } : room,
    );
  return useMutation({
    mutationFn: (input: ReportListingRequest) =>
      apiFetch<{ reported: true }>(`/rooms/${encodeURIComponent(id)}/report`, {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: markReported,
  });
}

// ---------- Hosting ----------

/** Null when the signed-in user hasn't become a host. */
export function useHostProfile(enabled = true) {
  return useQuery({
    queryKey: keys.hostProfile,
    queryFn: () => apiFetch<HostProfileDto | null>("/hosting/profile"),
    enabled,
  });
}

export function useSaveHostProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpsertHostProfileRequest) =>
      apiFetch<HostProfileDto>("/hosting/profile", { method: "PUT", body: JSON.stringify(input) }),
    onSuccess: (profile) => {
      queryClient.setQueryData(keys.hostProfile, profile);
      return Promise.all([
        // The host's "about" text shows on their rooms; the phone number is on the account.
        queryClient.invalidateQueries({ queryKey: keys.rooms }),
        queryClient.invalidateQueries({ queryKey: currentUserQueryKey }),
      ]);
    },
  });
}

export function useMyListings(enabled = true) {
  return useQuery({
    queryKey: keys.myListings,
    queryFn: () => apiFetch<HostListingDto[]>("/hosting/listings"),
    enabled,
  });
}

export function useMyListing(id: string, enabled = true) {
  return useQuery({
    queryKey: keys.myListing(id),
    queryFn: () => apiFetch<HostListingDto>(`/hosting/listings/${encodeURIComponent(id)}`),
    enabled,
  });
}

/** Everything that shows a host's rooms. */
function invalidateListings(queryClient: ReturnType<typeof useQueryClient>) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ["hosting"] }),
    queryClient.invalidateQueries({ queryKey: keys.rooms }),
  ]);
}

export function useCreateListing() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateListingRequest) =>
      apiFetch<HostListingDto>("/hosting/listings", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: () => invalidateListings(queryClient),
  });
}

export function useUpdateListing() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...changes }: UpdateListingRequest & { id: string }) =>
      apiFetch<HostListingDto>(`/hosting/listings/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(changes),
      }),
    onSuccess: (listing) => {
      queryClient.setQueryData(keys.myListing(listing.id), listing);
      return invalidateListings(queryClient);
    },
  });
}

export function useDeleteListing() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch<void>(`/hosting/listings/${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: () => invalidateListings(queryClient),
  });
}

// ---------- Stays ----------

export function useRentals(query: ListRentalsQuery, enabled = true) {
  return useQuery({
    queryKey: [...keys.rentals, "list", query],
    queryFn: () => apiFetch<Paginated<RentalDto>>(`/rentals${toQueryString(query)}`),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useRental(id: string, enabled = true) {
  return useQuery({
    queryKey: [...keys.rentals, "detail", id],
    queryFn: () => apiFetch<RentalDto>(`/rentals/${encodeURIComponent(id)}`),
    enabled,
  });
}

export function useRequestStay() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateRentalRequest) =>
      apiFetch<RentalDto>("/rentals", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: (rental) => {
      queryClient.setQueryData([...keys.rentals, "detail", rental.id], rental);
      return queryClient.invalidateQueries({ queryKey: [...keys.rentals, "list"] });
    },
  });
}

export function useRentalAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: RentalAction }) =>
      apiFetch<RentalDto>(`/rentals/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ action }) }),
    onSuccess: (rental) => {
      queryClient.setQueryData([...keys.rentals, "detail", rental.id], rental);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: [...keys.rentals, "list"] }),
        // Pending-request counts on the host's rooms.
        queryClient.invalidateQueries({ queryKey: keys.myListings }),
      ]);
    },
    // Someone else may have changed it first: show the latest state.
    onError: (_error, { id }) => queryClient.invalidateQueries({ queryKey: [...keys.rentals, "detail", id] }),
  });
}

export function useReviewStay(rentalId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateStayReviewRequest) =>
      apiFetch<RentalDto>(`/rentals/${encodeURIComponent(rentalId)}/review`, {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: (rental) => {
      queryClient.setQueryData([...keys.rentals, "detail", rental.id], rental);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: [...keys.rentals, "list"] }),
        // Room and host ratings change once reviews are published.
        queryClient.invalidateQueries({ queryKey: keys.rooms }),
        queryClient.invalidateQueries({ queryKey: keys.myListings }),
      ]);
    },
    // Already reviewed (e.g. in another tab), or the window closed: show what's saved.
    onError: () => queryClient.invalidateQueries({ queryKey: [...keys.rentals, "detail", rentalId] }),
  });
}
