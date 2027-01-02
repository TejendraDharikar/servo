import Link from "next/link";
import { Clock, MapPin, ArrowRight, UserRound, CalendarClock } from "lucide-react";
import { SEARCH_AVAILABILITY_DAYS, type ServiceDto } from "@servo/contracts";
import { RatingStars } from "../ui/rating-stars";
import { RemoteImage } from "../ui/remote-image";
import { PolicyTag } from "../ui/policy-tag";
import { formatDuration, formatNextFree, formatPrice } from "@/lib/format";

interface ServiceCardProps {
  service: ServiceDto;
  /** Hide the "by <provider>" line, e.g. on that provider's own page. */
  showProvider?: boolean;
}

export function ServiceCard({ service, showProvider = true }: ServiceCardProps) {
  return (
    <article
      data-tilt="5"
      className="group tilt-glare glow-border flex flex-col justify-between overflow-hidden rounded-3xl border border-zinc-200/70 bg-white shadow-[0_24px_48px_-36px_rgb(96_65_165/0.4)] lift hover:border-brand-primary/40"
    >
      {/* Top Image & Category Tag */}
      <div className="zoom-on-hover relative aspect-[16/10] w-full overflow-hidden bg-zinc-100">
        <RemoteImage
          src={service.imageUrl}
          alt={service.name}
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          className="object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute top-3 left-3">
          <span className="inline-flex items-center rounded-full bg-white/95 backdrop-blur-sm px-2.5 py-1 text-xs font-semibold text-brand-primary shadow-sm border border-brand-lavender-border">
            {service.category.name}
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col p-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
          {service.reviewsCount > 0 ? (
            <RatingStars rating={service.rating} reviewsCount={service.reviewsCount} />
          ) : (
            <span className="text-xs text-brand-muted">No reviews yet</span>
          )}
          <PolicyTag policy={service.provider.cancellationPolicy} />
        </div>

        <h3 className="font-heading text-lg font-bold tracking-tight text-brand-text group-hover:text-brand-primary transition-colors line-clamp-1 mb-1.5">
          {service.name}
        </h3>

        <p className="text-xs text-brand-muted line-clamp-2 leading-relaxed mb-4 flex-1">
          {service.description}
        </p>

        {/* Metadata info */}
        <div className="space-y-1.5 border-t border-zinc-100 pt-3 text-xs text-brand-muted mb-4">
          {showProvider && (
            <div className="flex items-center gap-1.5">
              <UserRound className="h-3.5 w-3.5 text-zinc-400" />
              <span className="truncate">
                by{" "}
                <Link href={`/providers/${service.provider.id}`} className="font-medium text-brand-text hover:text-brand-primary">
                  {service.provider.name}
                </Link>
              </span>
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-zinc-400" />
            <span>About {formatDuration(service.durationMinutes)}</span>
          </div>
          {/* Search results say when it's next free; other lists leave it out. */}
          {service.nextAvailableAt !== undefined && (
            <div className="flex items-center gap-1.5" data-next-free>
              <CalendarClock className="h-3.5 w-3.5 text-zinc-400" />
              {service.nextAvailableAt ? (
                <span>
                  Next free: <span className="font-medium text-brand-text">{formatNextFree(service.nextAvailableAt)}</span>
                </span>
              ) : (
                <span>No free times in the next {SEARCH_AVAILABILITY_DAYS} days</span>
              )}
            </div>
          )}
          {service.provider.location && (
            <div className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-zinc-400" />
              <span className="truncate">Service area: {service.provider.location}</span>
            </div>
          )}
        </div>

        {/* Footer: Price & Action */}
        <div className="flex items-center justify-between border-t border-zinc-100 pt-3">
          <div>
            <span className="text-[12px] text-brand-muted block uppercase tracking-wider">Starts at</span>
            <span className="font-heading text-xl font-bold tracking-tight text-brand-text">{formatPrice(service.price)}</span>
          </div>

          <Link
            href={`/services/${service.id}/book`}
            className="btn-brand gap-1.5 rounded-xl px-3.5 py-2 text-xs active:scale-95"
          >
            <span>Book Now</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
