import { catalogApi } from "@/lib/catalog-api";
import { categoriesTag } from "@/lib/cache-tags";
import { CategoryCard } from "../cards/category-card";
import { loadOrNull, SectionUnavailable } from "./section-unavailable";
import { Scene } from "@/components/visual/scene";
import { SectionHeading } from "./section-heading";

export async function CategoriesSection() {
  const categories = await loadOrNull(() => catalogApi.listCategories({ next: { revalidate: 300, tags: [categoriesTag] } }));

  return (
    <section className="py-16 md:py-24 bg-white border-b border-zinc-200/60">
      <div className="container mx-auto px-4 sm:px-8 max-w-7xl">
        <div className="reveal">
          <SectionHeading
            eyebrow="Explore services"
            title="Popular"
            accent="service categories"
            description="Reliable specialists across the jobs people ask for most, from a deep clean to a new light fitting."
            action={{ href: "/services", label: "Browse all categories" }}
          />
        </div>

        {/* Categories Grid */}
        {categories === null ? (
          <SectionUnavailable what="Service categories" />
        ) : (
          <Scene enter="door" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
            {categories.map((category) => (
              <CategoryCard key={category.id} category={category} />
            ))}
          </Scene>
        )}
      </div>
    </section>
  );
}
