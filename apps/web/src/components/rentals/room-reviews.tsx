"use client";

import { ReviewItem } from "@/components/reviews/review-item";
import { useRoomReviews } from "@/hooks/use-rentals";
import { formatDay } from "@/lib/rentals";

/** Published renter reviews on a room page, five at a time. */
export function RoomReviews({ roomId, total }: { roomId: string; total: number }) {
  const query = useRoomReviews(roomId, total > 0);
  const reviews = query.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <section className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-xs" aria-labelledby="room-reviews-heading">
      <h2 id="room-reviews-heading" className="mb-1 text-base font-bold">
        Reviews ({total})
      </h2>
      <p className="mb-4 text-xs text-brand-muted">Only renters whose stay has ended can review a room.</p>
      {total === 0 ? (
        <p className="text-sm text-brand-muted">No reviews yet.</p>
      ) : query.isPending ? (
        <div className="h-16 animate-pulse rounded-lg bg-zinc-100" aria-label="Loading reviews" />
      ) : query.isError ? (
        <p role="alert" className="text-sm text-red-700">
          Couldn&apos;t load reviews. {query.error.message}
        </p>
      ) : (
        <>
          <ul className="divide-y divide-zinc-100">
            {reviews.map((review) => (
              <li key={review.id} className="py-4 first:pt-0 last:pb-0">
                <ReviewItem
                  rating={review.rating}
                  comment={review.comment}
                  createdAt={review.publishedAt}
                  author={review.authorName}
                  detail={`stayed from ${formatDay(review.stayedFrom)}`}
                />
              </li>
            ))}
          </ul>
          {query.hasNextPage && (
            <button
              type="button"
              disabled={query.isFetchingNextPage}
              onClick={() => query.fetchNextPage()}
              className="mt-5 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
            >
              {query.isFetchingNextPage ? "Loading…" : `Show more reviews (${total - reviews.length} more)`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
