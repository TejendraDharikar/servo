import { RatingStars } from "@/components/ui/rating-stars";
import { formatMonthYear } from "@/lib/format";

interface ReviewItemProps {
  rating: number;
  comment: string | null;
  createdAt: string;
  /** Who wrote it; omitted when it's obvious (e.g. your own review). */
  author?: string;
  serviceName?: string;
  /** Any other short context shown after the stars (e.g. when a stay began). */
  detail?: string;
}

/** One review, as listed on a provider profile or a booking. */
export function ReviewItem({ rating, comment, createdAt, author, serviceName, detail }: ReviewItemProps) {
  return (
    <article>
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3">
        {author && <span className="text-sm font-semibold text-brand-text">{author}</span>}
        <span className="text-xs text-brand-muted">{formatMonthYear(createdAt)}</span>
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <RatingStars rating={rating} showScore={false} />
        {(serviceName ?? detail) && <span className="text-xs text-brand-muted">· {serviceName ?? detail}</span>}
      </div>
      {comment && <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-zinc-700">{comment}</p>}
    </article>
  );
}
