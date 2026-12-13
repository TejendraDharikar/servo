import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { catalogApi } from "@/lib/catalog-api";
import { ProviderCard } from "../cards/provider-card";
import { loadOrNull, SectionUnavailable } from "./section-unavailable";

export async function RecommendedProvidersSection() {
  const result = await loadOrNull(() =>
    catalogApi.listProviders({ sort: "rating", limit: 3 }, { next: { revalidate: 60 } }),
  );
  const recommendedProviders = result?.items ?? [];

  return (
    <section className="py-16 md:py-20 bg-white border-b border-zinc-200/60">
      <div className="reveal container mx-auto px-4 sm:px-8 max-w-7xl">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-primary mb-1">
              <ShieldCheck className="h-4 w-4" />
              <span>Vetted Specialists</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-brand-text tracking-tight">
              Recommended Local Providers
            </h2>
            <p className="text-sm text-brand-muted mt-1 max-w-lg">
              Top-rated contractors and technicians with verified credentials, customer ratings, and confirmed licenses.
            </p>
          </div>

          <Link
            href="/providers"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-primary hover:text-brand-primary-hover transition-colors"
          >
            <span>Explore all providers</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Providers Grid */}
        {result === null ? (
          <SectionUnavailable what="Recommended providers" />
        ) : (
          <div className="stagger grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {recommendedProviders.map((provider) => (
              <ProviderCard key={provider.id} provider={provider} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
