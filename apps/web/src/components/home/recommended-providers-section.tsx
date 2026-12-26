import { catalogApi } from "@/lib/catalog-api";
import { ProviderCard } from "../cards/provider-card";
import { loadOrNull, SectionUnavailable } from "./section-unavailable";
import { SectionHeading } from "./section-heading";

export async function RecommendedProvidersSection() {
  const result = await loadOrNull(() =>
    catalogApi.listProviders({ sort: "rating", limit: 3 }, { next: { revalidate: 60 } }),
  );
  const recommendedProviders = result?.items ?? [];

  return (
    <section className="py-16 md:py-24 bg-white border-b border-zinc-200/60">
      <div className="reveal container mx-auto px-4 sm:px-8 max-w-7xl">
        <SectionHeading
          eyebrow="Local pros"
          title={<>Recommended <span className="text-gradient">local providers</span></>}
          description="Pros near you, with their customers' ratings, jobs done and starting prices."
          action={{ href: "/providers", label: "Explore all providers" }}
        />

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
