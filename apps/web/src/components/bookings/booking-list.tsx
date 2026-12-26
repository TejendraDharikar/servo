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
    <li className="group lift glow-border relative flex flex-col gap-4 rounded-3xl border border-zinc-200/70 bg-white p-4 shadow-xs sm:flex-row sm:p-5">
      <div className="zoom-on-hover relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-2xl bg-zinc-100 sm:aspect-square sm:w-28">
        <RemoteImage src={booking.service.imageUrl} alt={booking.service.name} sizes="(max-width: 640px) 100vw, 112px" className="object-cover" />
        {/* The day, like a page torn off a calendar. */}
        <span
          aria-hidden
          className="absolute top-2 left-2 flex flex-col items-center rounded-xl bg-white/90 px-2 py-1 leading-none shadow-md backdrop-blur"
        >
          <span className="text-[10px] font-bold tracking-wider text-brand-primary uppercase">
            {new Date(booking.scheduledAt).toLocaleDateString("en-US", { month: "short" })}
          </span>
          <span className="font-heading text-lg font-bold text-brand-text">{new Date(booking.scheduledAt).getDate()}</span>
        </span>
      </div>
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/bookings/${booking.id}`}
            className="line-clamp-2 font-heading text-lg leading-snug font-bold tracking-tight text-brand-text hover:text-brand-primary sm:truncate"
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
          <li key={i} className="h-36 animate-pulse rounded-3xl bg-gradient-to-r from-zinc-100 via-zinc-50 to-zinc-100" />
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
      <div className="flex flex-col items-center rounded-3xl border border-dashed border-brand-lavender-border bg-white/60 px-6 py-12 text-center text-sm text-brand-muted">
        <span className="float-slow mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-lavender to-white text-brand-primary shadow-md shadow-brand-primary/10">
          <CalendarDays className="h-7 w-7" />
        </span>
        <p className="max-w-sm">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className={query.isPlaceholderData ? "opacity-60 transition-opacity" : undefined}>
      <ul className="stagger space-y-4">
        {items.map((booking) => (
          <BookingListItem key={booking.id} booking={booking} viewer={viewer} />
        ))}
      </ul>
      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between text-sm">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 font-semibold shadow-2xs hover:border-brand-primary hover:text-brand-primary disabled:opacity-40"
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
            className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 font-semibold shadow-2xs hover:border-brand-primary hover:text-brand-primary disabled:opacity-40"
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
    <div
      role="tablist"
      className="mb-6 inline-flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-zinc-200/70 bg-white p-1 shadow-xs"
    >
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          role="tab"
          aria-selected={value === tab.value}
          onClick={() => onChange(tab.value)}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
            value === tab.value
              ? "bg-gradient-to-r from-brand-primary to-[#8b5cf6] text-white shadow-md shadow-brand-primary/30"
              : "text-zinc-600 hover:bg-brand-lavender/60 hover:text-brand-primary"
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
