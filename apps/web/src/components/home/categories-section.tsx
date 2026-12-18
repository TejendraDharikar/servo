import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { catalogApi } from "@/lib/catalog-api";
import { categoriesTag } from "@/lib/cache-tags";
import { CategoryCard } from "../cards/category-card";
import { loadOrNull, SectionUnavailable } from "./section-unavailable";

export async function CategoriesSection() {
  const categories = await loadOrNull(() => catalogApi.listCategories({ next: { revalidate: 300, tags: [categoriesTag] } }));

  return (
    <section className="py-16 md:py-20 bg-white border-b border-zinc-200/60">
      <div className="reveal container mx-auto px-4 sm:px-8 max-w-7xl">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-brand-primary block mb-1">
              Explore Services
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-brand-text tracking-tight">
              Popular Service Categories
            </h2>
            <p className="text-sm text-brand-muted mt-1 max-w-lg">
              Explore reliable specialists across our most requested home improvement and repair categories.
            </p>
          </div>

          <Link
            href="/services"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-primary hover:text-brand-primary-hover transition-colors"
          >
            <span>Browse all categories</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Categories Grid */}
        {categories === null ? (
          <SectionUnavailable what="Service categories" />
        ) : (
          <div className="stagger grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            {categories.map((category) => (
              <CategoryCard key={category.id} category={category} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
