import Link from "next/link";
import { ShieldCheck, MapPin, ArrowRight } from "lucide-react";
import type { ProviderSummaryDto } from "@servo/contracts";
import { RatingStars } from "../ui/rating-stars";
import { SaveButton } from "../ui/save-button";
import { PolicyTag } from "../ui/policy-tag";
import { InitialsFallback, RemoteImage } from "../ui/remote-image";
import { formatPrice } from "@/lib/format";

interface ProviderCardProps {
  provider: ProviderSummaryDto;
}

export function ProviderCard({ provider }: ProviderCardProps) {
  return (
    <article
      data-tilt="5"
      className="group tilt-glare glow-border relative flex flex-col justify-between rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm lift hover:border-brand-primary/40"
    >
      <div>
        <SaveButton kind="providers" id={provider.id} name={provider.name} className="absolute right-4 top-4" />
        {/* Header: Photo + Info */}
        <div className="flex items-start gap-4 mb-4">
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-brand-lavender bg-zinc-100 shadow-sm">
            <RemoteImage
              src={provider.avatarUrl}
              alt={provider.name}
              sizes="64px"
              className="object-cover"
              fallback={<InitialsFallback name={provider.name} className="text-lg" />}
            />
          </div>

          <div className="min-w-0 flex-1 pr-8">
            <div className="flex items-center gap-1.5 mb-1">
              <h3 className="font-semibold text-base text-brand-text truncate group-hover:text-brand-primary transition-colors">
                {provider.name}
              </h3>
              {provider.isVerified && (
                <span title="Verified Professional" className="inline-flex items-center text-brand-primary shrink-0">
                  <ShieldCheck className="h-4 w-4 fill-brand-lavender text-brand-primary" />
                </span>
              )}
            </div>

            {provider.profession && (
              <p className="text-xs font-medium text-brand-primary truncate mb-1">{provider.profession}</p>
            )}

            {provider.location && (
              <div className="flex items-center gap-1 text-xs text-brand-muted truncate">
                <MapPin className="h-3 w-3 shrink-0 text-zinc-400" />
                <span className="truncate">{provider.location}</span>
              </div>
            )}
          </div>
        </div>

        {/* Ratings & Completed stats */}
        <div className="flex items-center justify-between rounded-lg bg-brand-bg px-3.5 py-2 mb-4 border border-zinc-100">
          {provider.reviewsCount > 0 ? (
            <RatingStars rating={provider.rating} reviewsCount={provider.reviewsCount} />
          ) : (
            <span className="text-xs text-brand-muted">No reviews yet</span>
          )}
          <span className="text-xs font-medium text-brand-text">{provider.completedJobs} jobs done</span>
        </div>

        <div className="mb-4">
          <PolicyTag policy={provider.cancellationPolicy} />
        </div>

        {/* Bio */}
        {provider.bio && (
          <p className="text-xs text-brand-muted leading-relaxed line-clamp-2 mb-4">{provider.bio}</p>
        )}

        {/* Services Offered Tags */}
        {provider.servicesOffered.length > 0 && (
          <div className="mb-4">
            <span className="text-[12px] font-medium text-brand-muted uppercase tracking-wider block mb-1.5">
              Specialties
            </span>
            <div className="flex flex-wrap gap-1">
              {provider.servicesOffered.map((service) => (
                <span key={service} className="rounded bg-zinc-100 px-2 py-0.5 text-[12px] text-zinc-700">
                  {service}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer: Starting price & View Profile link */}
      <div className="flex items-center justify-between border-t border-zinc-100 pt-4 mt-2">
        <div>
          {provider.startingPrice !== null && (
            <>
              <span className="text-[12px] text-brand-muted block uppercase tracking-wider">Starts at</span>
              <span className="text-base font-bold text-brand-text">{formatPrice(provider.startingPrice)}</span>
            </>
          )}
        </div>

        <Link
          href={`/providers/${provider.id}`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-brand-primary/20 bg-brand-lavender/40 px-3.5 py-2 text-xs font-semibold text-brand-primary transition-all hover:bg-brand-primary hover:text-white active:scale-95 shadow-sm"
        >
          <span>View Profile</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  );
}
