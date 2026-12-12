import { Star } from "lucide-react";

interface RatingStarsProps {
  rating: number;
  reviewsCount?: number;
  size?: "sm" | "md";
  showScore?: boolean;
}

export function RatingStars({
  rating,
  reviewsCount,
  size = "sm",
  showScore = true,
}: RatingStarsProps) {
  const iconSizeClass = size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4";
  const textSizeClass = size === "sm" ? "text-xs" : "text-sm";

  return (
    <div className="inline-flex items-center gap-1.5" aria-label={`Rating: ${rating} out of 5`}>
      <div className="flex items-center text-amber-500">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`${iconSizeClass} ${
              star <= Math.round(rating)
                ? "fill-amber-400 text-amber-400"
                : "text-zinc-300 dark:text-zinc-600"
            }`}
          />
        ))}
      </div>
      {showScore && (
        <span className={`font-semibold text-brand-text ${textSizeClass}`}>
          {rating.toFixed(1)}
        </span>
      )}
      {reviewsCount !== undefined && (
        <span className={`text-brand-muted ${textSizeClass}`}>
          ({reviewsCount})
        </span>
      )}
    </div>
  );
}
