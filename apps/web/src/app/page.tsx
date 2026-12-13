import { connection } from "next/server";
import Navbar from "@/components/layout/navbar";
import Footer from "@/components/layout/footer";
import { HeroSection } from "@/components/home/hero-section";
import { CategoriesSection } from "@/components/home/categories-section";
import { FeaturedServicesSection } from "@/components/home/featured-services-section";
import { RecommendedProvidersSection } from "@/components/home/recommended-providers-section";
import { HowItWorksSection } from "@/components/home/how-it-works-section";
import { TrustSafetySection } from "@/components/home/trust-safety-section";
import { TestimonialsSection } from "@/components/home/testimonials-section";
import { CtaSection } from "@/components/home/cta-section";

export default async function LandingPage() {
  // Render per request rather than at build time: the API isn't reachable during the
  // image build. API responses are still cached for 60 s by the sections' fetches.
  await connection();

  return (
    <div className="flex min-h-screen flex-col bg-brand-bg text-brand-text">
      <Navbar />

      <main className="flex-1">
        {/* 1. Hero Section with practical search bar & quick pills */}
        <HeroSection />

        {/* 2. Popular Service Categories (Cleaning, Plumbing, Electrical, Painting, Appliance Repair, Moving) */}
        <CategoriesSection />

        {/* 3. Featured Services */}
        <FeaturedServicesSection />

        {/* 4. Recommended Providers */}
        <RecommendedProvidersSection />

        {/* 5. How Servo Works (Discover, Book, Get It Done) */}
        <HowItWorksSection />

        {/* 6. Trust & Safety (Verified pros, upfront rates, authentic reviews) */}
        <TrustSafetySection />

        {/* 7. Customer Testimonials */}
        <TestimonialsSection />

        {/* 8. Final Call to Action */}
        <CtaSection />
      </main>

      <Footer />
    </div>
  );
}
