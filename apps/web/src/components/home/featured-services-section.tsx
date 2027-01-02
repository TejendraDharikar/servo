import { catalogApi } from "@/lib/catalog-api";
import { ServiceCard } from "../cards/service-card";
import { loadOrNull, SectionUnavailable } from "./section-unavailable";
import { Scene } from "@/components/visual/scene";
import { SectionHeading } from "./section-heading";

export async function FeaturedServicesSection() {
  // "Featured" = most reviewed for now; revisit once there is a curated flag.
  const result = await loadOrNull(() =>
    catalogApi.listServices({ sort: "popular", limit: 4 }, { next: { revalidate: 60 } }),
  );
  const featuredServices = result?.items ?? [];

  return (
    <section className="py-16 md:py-24 bg-brand-bg border-b border-zinc-200/60">
      <div className="container mx-auto px-4 sm:px-8 max-w-7xl">
        <div className="reveal">
          <SectionHeading
            eyebrow="Top picks"
            title="Featured"
            accent="home services"
            description="The services customers book most, each with its price shown before you book."
            action={{ href: "/services", label: "View all services" }}
          />
        </div>

        {/* Services Grid */}
        {result === null ? (
          <SectionUnavailable what="Featured services" />
        ) : (
          <Scene enter="deal" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredServices.map((service) => (
              <div key={service.id} className="grid">
                <ServiceCard service={service} />
              </div>
            ))}
          </Scene>
        )}
      </div>
    </section>
  );
}
