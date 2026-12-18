"use client";

import { useState } from "react";
import { useMoreProviderReviews } from "@/hooks/use-catalog";
import { ReviewItem } from "./review-item";

interface MoreProviderReviewsProps {
  providerId: string;
  /** Shown on the provider's replies. */
  providerName: string;
  /** How many reviews the server already rendered (the first page). */
  pageSize: number;
  total: number;
}

/** "Show more reviews" below the ones rendered on the server. */
export function MoreProviderReviews({ providerId, providerName, pageSize, total }: MoreProviderReviewsProps) {
  const [open, setOpen] = useState(false);
  const query = useMoreProviderReviews(providerId, pageSize, open);

  if (total <= pageSize) return null;

  const reviews = query.data?.pages.flatMap((page) => page.items) ?? [];
  const canLoadMore = !open || query.hasNextPage;
  const loading = query.isFetching;

  return (
    <>
      {reviews.length > 0 && (
        <ul className="divide-y divide-zinc-100 border-t border-zinc-100">
          {reviews.map((review) => (
            <li key={review.id} className="py-4 last:pb-0">
              <ReviewItem {...review} author={review.customerName} replyAuthor={providerName} />
            </li>
          ))}
        </ul>
      )}
      {query.isError && (
        <p role="alert" className="mt-4 text-sm text-red-700">
          Couldn&apos;t load more reviews. {query.error.message}
        </p>
      )}
      {canLoadMore && (
        <button
          type="button"
          disabled={loading}
          onClick={() => (open ? query.fetchNextPage() : setOpen(true))}
          className="mt-5 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
        >
          {loading ? "Loading…" : `Show more reviews (${total - pageSize - reviews.length} more)`}
        </button>
      )}
    </>
  );
}
