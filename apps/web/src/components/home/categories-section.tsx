import { catalogApi } from "@/lib/catalog-api";
import { categoriesTag } from "@/lib/cache-tags";
import { CategoryCard } from "../cards/category-card";
import { loadOrNull, SectionUnavailable } from "./section-unavailable";
import { SectionHeading } from "./section-heading";

export async function CategoriesSection() {
  const categories = await loadOrNull(() => catalogApi.listCategories({ next: { revalidate: 300, tags: [categoriesTag] } }));

  return (
    <section className="py-16 md:py-24 bg-white border-b border-zinc-200/60">
      <div className="reveal container mx-auto px-4 sm:px-8 max-w-7xl">
        <SectionHeading
          eyebrow="Explore services"
          title={<>Popular <span className="text-gradient">service categories</span></>}
          description="Reliable specialists across the jobs people ask for most, from a deep clean to a new light fitting."
          action={{ href: "/services", label: "Browse all categories" }}
        />

        {/* Categories Grid */}
        {categories === null ? (
          <SectionUnavailable what="Service categories" />
        ) : (
          <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
            {categories.map((category) => (
              <CategoryCard key={category.id} category={category} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
