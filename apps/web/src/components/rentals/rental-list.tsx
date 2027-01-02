"use client";

import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, MapPin, Star, UserRound } from "lucide-react";
import type { Paginated, RentalDto } from "@servo/contracts";
import type { UseQueryResult } from "@tanstack/react-query";
import { RemoteImage } from "@/components/ui/remote-image";
import { UnreadMessagesBadge } from "@/components/messages/unread-messages-badge";
import { formatPrice } from "@/lib/format";
import { formatDay, stayLength } from "@/lib/rentals";
import { RentalActions } from "./rental-actions";
import { RentalStatusBadge } from "./rental-status-badge";
import { Scene } from "@/components/visual/scene";
import { EmptyScene } from "@/components/visual/empty-scene";

export function RentalListItem({ rental }: { rental: RentalDto }) {
  const asHost = rental.viewerRole === "host";
  return (
    <li className="flex flex-col gap-4 py-5 first:pt-0 last:pb-0 sm:flex-row">
      <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-lg bg-zinc-100 sm:w-32">
        <RemoteImage src={rental.listing.photoUrl} alt={rental.listing.title} sizes="128px" className="object-cover" />
      </div>
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/stays/${rental.id}`} className="truncate font-semibold text-brand-text hover:text-brand-primary">
            {rental.listing.title}
          </Link>
          <RentalStatusBadge status={rental.status} />
          <UnreadMessagesBadge kind="stay" id={rental.id} />
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-brand-muted">
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="h-3.5 w-3.5" />
            {formatDay(rental.startDate)} → {formatDay(rental.endDate)} ({stayLength(rental.stayType, rental.units)})
          </span>
          <span className="inline-flex items-center gap-1">
            <UserRound className="h-3.5 w-3.5" />
            {asHost ? `from ${rental.renter.name}` : `hosted by ${rental.host.name}`}
          </span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" />
            {rental.listing.area}
          </span>
          <span className="font-semibold text-brand-text">{formatPrice(rental.total)}</span>
        </div>
        <div className="pt-1.5">
          <RentalActions rental={rental} size="sm" />
          {rental.canReview && (
            <Link
              href={`/stays/${rental.id}#review`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
            >
              <Star className="h-3.5 w-3.5" />
              {asHost ? "Review your guest" : "Review your stay"}
            </Link>
          )}
          {rental.myReview && (
            <span className="inline-flex items-center gap-1 text-xs text-brand-muted">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              You rated {rental.myReview.rating}/5
            </span>
          )}
        </div>
      </div>
    </li>
  );
}

interface RentalListProps {
  query: UseQueryResult<Paginated<RentalDto>>;
  emptyMessage: React.ReactNode;
  page: number;
  onPageChange: (page: number) => void;
}

/** A page of stays with loading, error, empty and pagination states. */
export function RentalList({ query, emptyMessage, page, onPageChange }: RentalListProps) {
  if (query.isPending) {
    return (
      <ul className="space-y-4" aria-busy="true" aria-label="Loading stays">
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
      <EmptyScene>
        <p>{emptyMessage}</p>
      </EmptyScene>
    );
  }

  return (
    <div className={query.isPlaceholderData ? "opacity-60 transition-opacity" : undefined}>
      <Scene as="ul" enter="tip" className="divide-y divide-zinc-100">
        {items.map((rental) => (
          <RentalListItem key={rental.id} rental={rental} />
        ))}
      </Scene>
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
