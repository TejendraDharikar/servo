import { LogoMark } from "@/components/brand/logo";
import { catalogApi } from "@/lib/catalog-api";
import { ProviderCard } from "../cards/provider-card";
import { loadOrNull, SectionUnavailable } from "./section-unavailable";
import { Scene } from "@/components/visual/scene";
import { SectionHeading } from "./section-heading";

export async function RecommendedProvidersSection() {
  const result = await loadOrNull(() =>
    catalogApi.listProviders({ sort: "rating", limit: 3 }, { next: { revalidate: 60 } }),
  );
  const recommendedProviders = result?.items ?? [];

  return (
    <section className="py-16 md:py-24 bg-white border-b border-zinc-200/60">
      <div className="container mx-auto px-4 sm:px-8 max-w-7xl">
        <div className="reveal">
          <SectionHeading
            eyebrow="Local pros"
            title="Recommended"
            accent="local providers"
            description="Pros near you, with their customers' ratings, jobs done and starting prices."
            action={{ href: "/providers", label: "Explore all providers" }}
          />
        </div>

        {/* Providers Grid */}
        {result === null ? (
          <SectionUnavailable what="Recommended providers" />
        ) : (
          <Scene enter="flip" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {recommendedProviders.map((provider) => (
              <div key={provider.id} className="flip-card">
                <div className="flip-body">
                  <div className="flip-front">
                    <ProviderCard provider={provider} />
                  </div>
                  <div aria-hidden className="flip-back">
                    <LogoMark className="h-16 w-16" />
                  </div>
                </div>
              </div>
            ))}
          </Scene>
        )}
      </div>
    </section>
  );
}
