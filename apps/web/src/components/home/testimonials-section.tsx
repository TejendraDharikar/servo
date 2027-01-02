import Link from "next/link";
import { Quote } from "lucide-react";
import type { HighlightsDto } from "@servo/contracts";
import { RatingStars } from "../ui/rating-stars";
import { InitialsFallback } from "../ui/remote-image";
import { Scene } from "@/components/visual/scene";
import { SectionHeading } from "./section-heading";

/** Recent real reviews from customers. Hidden until there are some worth quoting. */
export function TestimonialsSection({ highlights }: { highlights: HighlightsDto | null }) {
  if (!highlights || highlights.recentReviews.length === 0) return null;
  const { recentReviews, reviewsCount, averageRating } = highlights;

  return (
    <section className="py-16 md:py-24 bg-brand-bg border-b border-zinc-200/60">
      <div className="container mx-auto px-4 sm:px-8 max-w-7xl">
        <div className="reveal">
          <SectionHeading
            align="center"
            eyebrow="Customer reviews"
            title="What"
            accent="customers say"
            description={
              <>
                Recent reviews from customers who booked through Servo. Only customers with a finished job can
                review, and the average across all {reviewsCount.toLocaleString("en-US")}{" "}
                {reviewsCount === 1 ? "review" : "reviews"} is {averageRating.toFixed(1)} out of 5.
              </>
            }
          />
        </div>

        <Scene enter="unfold" className="grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-5">
          {recentReviews.map((review) => (
            <div key={review.id} className="grid">
              <figure
                data-tilt="5"
                className="lift tilt-glare flex flex-col justify-between rounded-2xl border border-zinc-200/80 bg-white p-7 shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <RatingStars rating={review.rating} showScore={false} />
                    <Quote className="h-6 w-6 text-brand-primary/20" />
                  </div>
                  <blockquote className="font-serif text-[1.35rem] leading-snug italic text-zinc-800 mb-6">
                    &ldquo;{review.comment}&rdquo;
                  </blockquote>
                </div>

                <figcaption className="flex items-center gap-3.5 border-t border-zinc-100 pt-4">
                  <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full">
                    <InitialsFallback name={review.customerName} className="text-sm" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-sm text-brand-text truncate">{review.customerName}</p>
                    <p className="text-xs text-brand-muted truncate">
                      {review.serviceName} with{" "}
                      <Link href={`/providers/${review.providerId}`} className="font-medium text-brand-primary hover:underline">
                        {review.providerName}
                      </Link>
                    </p>
                  </div>
                </figcaption>
              </figure>
            </div>
          ))}
        </Scene>
      </div>
    </section>
  );
}
