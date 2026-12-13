import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { catalogApi } from "@/lib/catalog-api";
import { ServiceCard } from "../cards/service-card";
import { loadOrNull, SectionUnavailable } from "./section-unavailable";

export async function FeaturedServicesSection() {
  // "Featured" = most reviewed for now; revisit once there is a curated flag.
  const result = await loadOrNull(() =>
    catalogApi.listServices({ sort: "popular", limit: 4 }, { next: { revalidate: 60 } }),
  );
  const featuredServices = result?.items ?? [];

  return (
    <section className="py-16 md:py-20 bg-brand-bg border-b border-zinc-200/60">
      <div className="reveal container mx-auto px-4 sm:px-8 max-w-7xl">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-brand-primary block mb-1">
              Top Picks
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-brand-text tracking-tight">
              Featured Home Services
            </h2>
            <p className="text-sm text-brand-muted mt-1 max-w-lg">
              Frequently booked services with guaranteed upfront rates and verified specialist availability.
            </p>
          </div>

          <Link
            href="/services"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-primary hover:text-brand-primary-hover transition-colors"
          >
            <span>View all services</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Services Grid */}
        {result === null ? (
          <SectionUnavailable what="Featured services" />
        ) : (
          <div className="stagger grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredServices.map((service) => (
              <ServiceCard key={service.id} service={service} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
