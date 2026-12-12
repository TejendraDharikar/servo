import Link from "next/link";
import { Clock, MapPin, ArrowRight, UserRound } from "lucide-react";
import type { ServiceDto } from "@servo/contracts";
import { RatingStars } from "../ui/rating-stars";
import { RemoteImage } from "../ui/remote-image";
import { formatPrice } from "@/lib/format";

interface ServiceCardProps {
  service: ServiceDto;
  /** Hide the "by <provider>" line, e.g. on that provider's own page. */
  showProvider?: boolean;
}

export function ServiceCard({ service, showProvider = true }: ServiceCardProps) {
  return (
    <article className="group flex flex-col justify-between overflow-hidden rounded-xl border border-zinc-200/80 bg-white shadow-sm transition-all duration-200 hover:border-brand-primary/40 hover:shadow-md">
      {/* Top Image & Category Tag */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-100">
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
        <div className="mb-2">
          {service.reviewsCount > 0 ? (
            <RatingStars rating={service.rating} reviewsCount={service.reviewsCount} />
          ) : (
            <span className="text-xs text-brand-muted">No reviews yet</span>
          )}
        </div>

        <h3 className="font-semibold text-base text-brand-text group-hover:text-brand-primary transition-colors line-clamp-1 mb-2">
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
          {service.durationEstimate && (
            <div className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-zinc-400" />
              <span>Est. time: {service.durationEstimate}</span>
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
            <span className="text-[11px] text-brand-muted block uppercase tracking-wider">Starts at</span>
            <span className="text-lg font-bold text-brand-text">{formatPrice(service.price)}</span>
          </div>

          <Link
            href={`/providers/${service.provider.id}#services`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:bg-brand-primary-hover active:scale-95"
          >
            <span>Book Now</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
