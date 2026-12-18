import { RatingStars } from "@/components/ui/rating-stars";
import { formatMonthYear } from "@/lib/format";

interface ReviewItemProps {
  rating: number;
  comment: string | null;
  createdAt: string;
  /** Set when the author changed the review after posting it. */
  editedAt?: string | null;
  /** Who wrote it; omitted when it's obvious (e.g. your own review). */
  author?: string;
  serviceName?: string;
  /** Any other short context shown after the stars (e.g. when a stay began). */
  detail?: string;
  /** The provider's public reply. */
  reply?: string | null;
  repliedAt?: string | null;
  /** Who replied: the provider's name, or "you" on the provider's own booking. */
  replyAuthor?: string;
}

/** One review, as listed on a provider profile or a booking. */
export function ReviewItem({
  rating,
  comment,
  createdAt,
  editedAt,
  author,
  serviceName,
  detail,
  reply,
  repliedAt,
  replyAuthor,
}: ReviewItemProps) {
  return (
    <article>
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3">
        {author && <span className="text-sm font-semibold text-brand-text">{author}</span>}
        <span className="text-xs text-brand-muted">
          {formatMonthYear(createdAt)}
          {editedAt && <span title={`Edited ${formatMonthYear(editedAt)}`}> · edited</span>}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <RatingStars rating={rating} showScore={false} />
        {(serviceName ?? detail) && <span className="text-xs text-brand-muted">· {serviceName ?? detail}</span>}
      </div>
      {comment && <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-zinc-700">{comment}</p>}
      {reply && (
        <div className="mt-3 rounded-r-lg border-l-2 border-brand-primary/40 bg-zinc-50 px-3 py-2">
          <p className="text-xs font-semibold text-brand-text">
            {replyAuthor ? `Reply from ${replyAuthor}` : "Reply"}
            {repliedAt && <span className="font-normal text-brand-muted"> · {formatMonthYear(repliedAt)}</span>}
          </p>
          <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-zinc-700">{reply}</p>
        </div>
      )}
    </article>
  );
}
