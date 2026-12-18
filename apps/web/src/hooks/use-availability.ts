"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AddTimeOffRequest,
  MyAvailabilityDto,
  ServiceAvailabilityDto,
  SetWorkingHoursRequest,
} from "@servo/contracts";
import { apiFetch, toQueryString } from "@/lib/api-client";

export const myAvailabilityKey = ["provider", "me", "availability"] as const;

/** Start times a customer can book on `date` ("YYYY-MM-DD"); off until a date is chosen. */
export function useServiceAvailability(serviceId: string, date: string) {
  return useQuery({
    queryKey: ["services", serviceId, "availability", date],
    queryFn: () =>
      apiFetch<ServiceAvailabilityDto>(`/services/${encodeURIComponent(serviceId)}/availability${toQueryString({ date })}`),
    enabled: /^\d{4}-\d{2}-\d{2}$/.test(date),
    // Times get taken; don't offer stale ones for long.
    staleTime: 30_000,
  });
}

/** The signed-in provider's working hours and time off. */
export function useMyAvailability() {
  return useQuery({
    queryKey: myAvailabilityKey,
    queryFn: () => apiFetch<MyAvailabilityDto>("/providers/me/availability"),
  });
}

function useAvailabilityMutation<TInput>(request: (input: TInput) => Promise<MyAvailabilityDto>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: (availability) => {
      queryClient.setQueryData(myAvailabilityKey, availability);
      // Customers' time pickers for this provider's services change too.
      return queryClient.invalidateQueries({
        predicate: (query) => query.queryKey[0] === "services" && query.queryKey[2] === "availability",
      });
    },
  });
}

export function useSetWorkingHours() {
  return useAvailabilityMutation((input: SetWorkingHoursRequest) =>
    apiFetch<MyAvailabilityDto>("/providers/me/availability/hours", { method: "PUT", body: JSON.stringify(input) }),
  );
}

export function useAddTimeOff() {
  return useAvailabilityMutation((input: AddTimeOffRequest) =>
    apiFetch<MyAvailabilityDto>("/providers/me/availability/time-off", { method: "POST", body: JSON.stringify(input) }),
  );
}

export function useRemoveTimeOff() {
  return useAvailabilityMutation((id: string) =>
    apiFetch<MyAvailabilityDto>(`/providers/me/availability/time-off/${encodeURIComponent(id)}`, { method: "DELETE" }),
  );
}
