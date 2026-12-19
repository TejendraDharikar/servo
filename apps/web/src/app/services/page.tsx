import { Suspense } from "react";
import type { Metadata } from "next";
import { catalogApi } from "@/lib/catalog-api";
import { categoriesTag } from "@/lib/cache-tags";
import Navbar from "@/components/layout/navbar";
import Footer from "@/components/layout/footer";
import { ServicesDiscoveryView } from "@/components/services/services-discovery-view";

interface ServicesPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** A category's page gets its own title, and is its own canonical page; other filters aren't. */
export async function generateMetadata({ searchParams }: ServicesPageProps): Promise<Metadata> {
  const slug = (await searchParams).category;
  const categories =
    typeof slug === "string"
      ? await catalogApi.listCategories({ next: { revalidate: 300, tags: [categoriesTag] } }).catch(() => [])
      : [];
  const category = categories.find((c) => c.slug === slug);
  if (!category) {
    return {
      title: "Local services",
      description: "Cleaning, repairs, moving and more from local pros. Compare prices and reviews, then book a time that suits you.",
      alternates: { canonical: "/services" },
    };
  }
  return {
    title: `${category.name} near you`,
    description:
      category.description ??
      `Book ${category.name.toLowerCase()} from local pros on Servo. Compare prices and reviews, then pick a time.`,
    alternates: { canonical: `/services?category=${encodeURIComponent(category.slug)}` },
  };
}

export default function ServicesPage() {
  return (
    <div className="flex min-h-screen flex-col bg-brand-bg text-brand-text">
      <Navbar />

      <main className="flex-1">
        <Suspense
          fallback={
            <div className="container mx-auto px-4 py-20 text-center text-sm text-brand-muted">
              Loading available services...
            </div>
          }
        >
          <ServicesDiscoveryView />
        </Suspense>
      </main>

      <Footer />
    </div>
  );
}
