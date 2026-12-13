import Image from "next/image";
import { Quote } from "lucide-react";
import { MOCK_TESTIMONIALS } from "@/data/mock-testimonials";
import { RatingStars } from "../ui/rating-stars";

export function TestimonialsSection() {
  return (
    <section className="py-16 md:py-24 bg-brand-bg border-b border-zinc-200/60">
      <div className="reveal container mx-auto px-4 sm:px-8 max-w-7xl">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-16">
          <span className="text-xs font-bold uppercase tracking-wider text-brand-primary block mb-2">
            Homeowner Feedback
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-brand-text tracking-tight mb-3">
            Trusted by Thousands of Residents
          </h2>
          <p className="text-sm sm:text-base text-brand-muted">
            Read authentic reviews from neighbors who booked their home repairs through Servo.
          </p>
        </div>

        {/* Testimonials Grid */}
        <div className="stagger grid grid-cols-1 md:grid-cols-3 gap-8">
          {MOCK_TESTIMONIALS.map((t) => (
            <div
              key={t.id}
              className="flex flex-col justify-between rounded-2xl border border-zinc-200/80 bg-white p-7 shadow-xs hover:shadow-md transition-shadow"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <RatingStars rating={t.rating} showScore={false} />
                  <Quote className="h-6 w-6 text-brand-primary/20" />
                </div>

                <p className="text-sm text-zinc-700 leading-relaxed italic mb-6">
                  &ldquo;{t.content}&rdquo;
                </p>
              </div>

              <div className="flex items-center gap-3.5 border-t border-zinc-100 pt-4">
                <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full bg-zinc-100 border border-brand-lavender-border">
                  <Image
                    src={t.avatarUrl}
                    alt={t.author}
                    fill
                    sizes="44px"
                    className="object-cover"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <h4 className="font-semibold text-sm text-brand-text truncate">
                    {t.author}
                  </h4>
                  <p className="text-xs text-brand-muted truncate">
                    {t.role} &bull; {t.location}
                  </p>
                  <span className="inline-block text-[12px] font-medium text-brand-primary">
                    Booked {t.serviceUsed}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
