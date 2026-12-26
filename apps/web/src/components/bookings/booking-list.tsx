"use client";

import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, MapPin, Repeat, Star, UserRound } from "lucide-react";
import type { BookingDto, Paginated } from "@servo/contracts";
import type { UseQueryResult } from "@tanstack/react-query";
import { RemoteImage } from "@/components/ui/remote-image";
import { UnreadMessagesBadge } from "@/components/messages/unread-messages-badge";
import { formatDateTime, formatDuration, formatPrice } from "@/lib/format";
import { BookingActions } from "./booking-actions";
import { BookingStatusBadge } from "./booking-status-badge";
import { TimeChangeBadge } from "./booking-time-change";
import { CustomerRecord } from "./cancellation-policy-note";
import { BookAgainLink, repeatText } from "./repeat";

/** Whose list this is: customers see the provider, providers see the customer. */
export type BookingViewer = "customer" | "provider";

export function BookingListItem({ booking, viewer }: { booking: BookingDto; viewer: BookingViewer }) {
  const counterpart = viewer === "customer" ? booking.provider.name : booking.customer.name;

  return (
    <li className="flex flex-col gap-4 py-5 first:pt-0 last:pb-0 sm:flex-row">
      <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-lg bg-zinc-100 sm:w-32">
        <RemoteImage src={booking.service.imageUrl} alt={booking.service.name} sizes="128px" className="object-cover" />
      </div>
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/bookings/${booking.id}`}
            className="truncate font-semibold text-brand-text hover:text-brand-primary"
          >
            {booking.service.name}
          </Link>
          <BookingStatusBadge status={booking.status} />
          <TimeChangeBadge booking={booking} />
          <UnreadMessagesBadge kind="booking" id={booking.id} />
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-brand-muted">
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="h-3.5 w-3.5" />
            {formatDateTime(booking.scheduledAt)} · {formatDuration(booking.durationMinutes)}
          </span>
          <span className="inline-flex items-center gap-1">
            <UserRound className="h-3.5 w-3.5" />
            {viewer === "customer" ? "with" : "for"} {counterpart}
          </span>
          {viewer === "provider" && booking.status === "PENDING" && (
            <CustomerRecord lateCancellations={booking.customerLateCancellations} noShows={booking.customerNoShows} />
          )}
          {viewer === "provider" && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {booking.address}
            </span>
          )}
          {booking.repeat?.active && (
            <span className="inline-flex items-center gap-1">
              <Repeat className="h-3.5 w-3.5" />
              {repeatText(booking.repeat.everyWeeks)}
            </span>
          )}
          <span className="font-semibold text-brand-text">{formatPrice(booking.price)}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1.5">
          <BookingActions booking={booking} viewer={viewer} size="sm" />
          {booking.canReview && (
            <Link
              href={`/bookings/${booking.id}#review`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
            >
              <Star className="h-3.5 w-3.5" />
              Leave a review
            </Link>
          )}
          {booking.review && (
            <span className="inline-flex items-center gap-1 text-xs text-brand-muted">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              {viewer === "customer" ? "You rated" : "Rated"} {booking.review.rating}/5
            </span>
          )}
          <BookAgainLink booking={booking} viewer={viewer} />
        </div>
      </div>
    </li>
  );
}

interface BookingListProps {
  query: UseQueryResult<Paginated<BookingDto>>;
  viewer: BookingViewer;
  emptyMessage: React.ReactNode;
  page: number;
  onPageChange: (page: number) => void;
}

/** A page of bookings with loading, error, empty and pagination states. */
export function BookingList({ query, viewer, emptyMessage, page, onPageChange }: BookingListProps) {
  if (query.isPending) {
    return (
      <ul className="space-y-4" aria-busy="true" aria-label="Loading bookings">
        {[0, 1, 2].map((i) => (
          <li key={i} className="h-20 animate-pulse rounded-lg bg-zinc-100" />
        ))}
      </ul>
    );
  }
  if (query.isError) {
    return (
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        <p className="mb-3">{query.error.message}</p>
        <button
          type="button"
          onClick={() => query.refetch()}
          className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-red-50"
        >
          Try again
        </button>
      </div>
    );
  }

  const { items, totalPages, total } = query.data;
  if (total === 0) {
    return (
      <div className="rounded-xl border border-dashed border-zinc-200 p-10 text-center text-sm text-brand-muted">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className={query.isPlaceholderData ? "opacity-60 transition-opacity" : undefined}>
      <ul className="divide-y divide-zinc-100">
        {items.map((booking) => (
          <BookingListItem key={booking.id} booking={booking} viewer={viewer} />
        ))}
      </ul>
      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between border-t border-zinc-100 pt-4 text-sm">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-3 py-1.5 font-medium disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" /> Previous
          </button>
          <span className="text-brand-muted">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-3 py-1.5 font-medium disabled:opacity-40"
          >
            Next <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}

/** Pill-style tabs used above booking lists. */
export function BookingTabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="tablist" className="mb-6 flex gap-2 overflow-x-auto">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          role="tab"
          aria-selected={value === tab.value}
          onClick={() => onChange(tab.value)}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
            value === tab.value
              ? "bg-brand-primary text-white"
              : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
          }`}
        >
          {tab.label}
          {tab.count !== undefined && tab.count > 0 && (
            <span
              className={`rounded-full px-1.5 text-[12px] ${
                value === tab.value ? "bg-white/25" : "bg-amber-100 text-amber-800"
              }`}
            >
              {tab.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
