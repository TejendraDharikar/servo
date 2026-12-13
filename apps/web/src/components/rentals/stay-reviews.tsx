"use client";

import { Clock, Star, UserRound } from "lucide-react";
import type { RentalDto, RenterReputationDto } from "@servo/contracts";
import { ReviewItem } from "@/components/reviews/review-item";
import { RatingStars } from "@/components/ui/rating-stars";
import { formatDateTime } from "@/lib/format";
import { StayReviewForm } from "./stay-review-form";

const card = "rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-xs";

/** The review part of a stay page: the form, your review, and theirs once published. */
export function StayReviews({ rental }: { rental: RentalDto }) {
  if (rental.status !== "ENDED") return null;
  const other = rental.viewerRole === "host" ? rental.renter.name : rental.host.name;
  const { myReview, theirReview, reviewDeadline } = rental;
  const myReviewHidden = myReview && new Date(myReview.publishedAt) > new Date();
  const windowClosed = reviewDeadline !== null && new Date(reviewDeadline) < new Date();

  return (
    <div className="space-y-6">
      {rental.canReview && (
        <section id="review" className={`scroll-mt-24 ${card}`}>
          <StayReviewForm rental={rental} />
        </section>
      )}

      {myReview && (
        <section className={card} aria-labelledby="my-review-heading">
          <h2 id="my-review-heading" className="mb-3 text-base font-bold">
            Your review
          </h2>
          <ReviewItem rating={myReview.rating} comment={myReview.comment} createdAt={myReview.createdAt} />
          {myReviewHidden && (
            <p className="mt-3 flex items-center gap-1.5 text-xs text-brand-muted">
              <Clock className="h-3.5 w-3.5" />
              Hidden from {other} until they review too, or until {formatDateTime(myReview.publishedAt)}.
            </p>
          )}
        </section>
      )}

      {theirReview ? (
        <section className={card} aria-labelledby="their-review-heading">
          <h2 id="their-review-heading" className="mb-3 text-base font-bold">
            {other}&apos;s review
          </h2>
          <ReviewItem rating={theirReview.rating} comment={theirReview.comment} createdAt={theirReview.publishedAt} />
        </section>
      ) : (
        myReview &&
        !windowClosed && (
          <p className="text-sm text-brand-muted">{other} hasn&apos;t reviewed this stay yet.</p>
        )
      )}

      {!myReview && !rental.canReview && windowClosed && (
        <p className="text-sm text-brand-muted">
          The time to review this stay ended on {formatDateTime(reviewDeadline!)}.
        </p>
      )}
    </div>
  );
}

/** For hosts deciding on a request: what other hosts said about this renter. */
export function RenterReputation({ name, reputation }: { name: string; reputation: RenterReputationDto }) {
  return (
    <section className={card} aria-labelledby="reputation-heading">
      <h2 id="reputation-heading" className="mb-1 flex items-center gap-2 text-base font-bold">
        <UserRound className="h-4 w-4 text-zinc-400" />
        {name} as a guest
      </h2>
      {reputation.reviewsCount === 0 ? (
        <p className="text-sm text-brand-muted">
          {reputation.staysCount === 0
            ? "No stays on Servo yet. Their message is the best way to get to know them."
            : `${reputation.staysCount} finished ${reputation.staysCount === 1 ? "stay" : "stays"}, no host reviews yet.`}
        </p>
      ) : (
        <>
          <p className="mb-4 flex flex-wrap items-center gap-2 text-sm text-brand-muted">
            <RatingStars rating={reputation.rating} reviewsCount={reputation.reviewsCount} size="md" />
            <span>
              · {reputation.staysCount} finished {reputation.staysCount === 1 ? "stay" : "stays"}
            </span>
          </p>
          <ul className="divide-y divide-zinc-100">
            {reputation.recent.map((r) => (
              <li key={r.id} className="py-3 first:pt-0 last:pb-0">
                <ReviewItem rating={r.rating} comment={r.comment} createdAt={r.publishedAt} author={`Host ${r.hostName}`} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/** Compact "★ 4.5 (3)" or "New" for room cards and headers. */
export function RoomRating({ rating, reviewsCount }: { rating: number; reviewsCount: number }) {
  if (reviewsCount === 0) return <span className="text-xs text-brand-muted">New</span>;
  return (
    <span className="inline-flex items-center gap-1 text-xs">
      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden />
      <span className="font-semibold text-brand-text">{rating.toFixed(1)}</span>
      <span className="text-brand-muted">({reviewsCount})</span>
    </span>
  );
}
