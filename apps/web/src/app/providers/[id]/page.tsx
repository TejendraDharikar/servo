import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShieldCheck, MapPin, ArrowLeft, Calendar, MessageSquareQuote } from "lucide-react";
import { CancellationPolicyNote } from "@/components/bookings/cancellation-policy-note";
import Navbar from "@/components/layout/navbar";
import Footer from "@/components/layout/footer";
import { ServiceCard } from "@/components/cards/service-card";
import { RatingStars } from "@/components/ui/rating-stars";
import { SaveButton } from "@/components/ui/save-button";
import { MoreProviderReviews } from "@/components/reviews/more-provider-reviews";
import { ReviewItem } from "@/components/reviews/review-item";
import { InitialsFallback, RemoteImage } from "@/components/ui/remote-image";
import { ApiError } from "@/lib/api-client";
import { catalogApi } from "@/lib/catalog-api";
import { providerTag } from "@/lib/cache-tags";
import { formatMonthYear, formatPrice } from "@/lib/format";
import { snippet } from "@/lib/site";
import { Aurora } from "@/components/visual/aurora";
import { breadcrumbJsonLd, JsonLd, providerJsonLd } from "@/components/seo/json-ld";

/** The API includes this many recent reviews with the profile. */
const RECENT_REVIEWS = 5;

interface ProviderDetailsPageProps {
  params: Promise<{ id: string }>;
}

/** Shared by generateMetadata and the page, so the provider is fetched once per request. */
const loadProvider = cache(async (id: string) => {
  try {
    // Tagged so a review or an edit can refresh it at once (lib/catalog-cache.ts).
    return await catalogApi.getProvider(id, { next: { revalidate: 60, tags: [providerTag(id)] } });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
});

export async function generateMetadata({ params }: ProviderDetailsPageProps): Promise<Metadata> {
  const { id } = await params;
  const provider = await loadProvider(id);
  const title = [provider.name, provider.profession, provider.location && `in ${provider.location}`]
    .filter(Boolean)
    .join(" · ");
  const rating = provider.reviewsCount > 0 ? ` Rated ${provider.rating.toFixed(1)}/5 from ${provider.reviewsCount} reviews.` : "";
  const description =
    snippet(provider.bio) ??
    snippet(
      `Book ${provider.name}${provider.profession ? `, ${provider.profession.toLowerCase()}` : ""} on Servo: ${
        provider.servicesOffered.slice(0, 3).join(", ") || "local services"
      }.${rating}`,
    );
  return {
    title,
    description,
    alternates: { canonical: `/providers/${id}` },
    openGraph: {
      type: "profile",
      title,
      description,
      url: `/providers/${id}`,
      // Without a photo, the site-wide picture is used.
      ...(provider.avatarUrl && { images: [{ url: provider.avatarUrl, alt: provider.name }] }),
    },
    twitter: provider.avatarUrl ? { card: "summary" } : undefined,
  };
}

export default async function ProviderDetailsPage({ params }: ProviderDetailsPageProps) {
  const provider = await loadProvider((await params).id);

  return (
    <div className="flex min-h-screen flex-col bg-brand-bg text-brand-text">
      <Navbar />

      <JsonLd
        data={[
          { "@context": "https://schema.org", ...providerJsonLd(provider) },
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Pros", path: "/providers" },
            { name: provider.name, path: `/providers/${provider.id}` },
          ]),
        ]}
      />
      <main className="flex-1 container mx-auto px-4 sm:px-8 py-10 max-w-5xl">
        {/* Back Link */}
        <div className="mb-6">
          <Link
            href="/providers"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-muted hover:text-brand-primary transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to all providers</span>
          </Link>
        </div>

        {/* Profile Card */}
        <div className="relative overflow-hidden rounded-[1.75rem] border border-zinc-200/80 bg-white p-6 sm:p-10 shadow-lg shadow-brand-primary/5 mb-8">
          {/* A cover of flowing silk; the photo overlaps its lower edge. */}
          <div aria-hidden className="relative -mx-6 -mt-6 mb-[-3rem] h-32 overflow-hidden bg-[#1E1240] sm:-mx-10 sm:-mt-10 sm:h-36">
            <Aurora variant="dark" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1E1240]/40 to-transparent" />
          </div>
          <div className="relative flex flex-col sm:flex-row items-start gap-6 pb-8 border-b border-zinc-100">
            {/* Avatar */}
            <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl border-4 border-white bg-zinc-100 shadow-lg shadow-brand-primary/20">
              <RemoteImage
                src={provider.avatarUrl}
                alt={provider.name}
                priority
                sizes="96px"
                className="object-cover"
                fallback={<InitialsFallback name={provider.name} className="text-2xl" />}
              />
            </div>

            {/* Info: below the cover on wide screens, beside the photo. */}
            <div className="flex-1 space-y-2 sm:pt-14">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-3xl sm:text-4xl text-brand-text">{provider.name}</h1>
                {provider.isVerified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-lavender px-2.5 py-0.5 text-xs font-bold text-brand-primary border border-brand-lavender-border">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Verified Specialist
                  </span>
                )}
                {/* Phones: top right of the card, beside the photo, instead of on a line of its own. */}
                <SaveButton
                  kind="providers"
                  id={provider.id}
                  name={provider.name}
                  variant="labeled"
                  className="ml-auto max-sm:absolute max-sm:right-6 max-sm:top-6"
                />
              </div>

              {provider.profession && (
                <p className="text-sm font-semibold text-brand-primary">{provider.profession}</p>
              )}

              {provider.location && (
                <div className="flex flex-wrap items-center gap-4 text-xs text-brand-muted">
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-zinc-400" />
                    {provider.location}
                  </span>
                </div>
              )}
            </div>

            {/* Quick Action */}
            {provider.startingPrice !== null && (
              <div className="sm:text-right w-full sm:w-auto sm:pt-14">
                <span className="text-xs text-brand-muted block">Starting rate</span>
                <span className="text-2xl font-black text-brand-text block mb-3">
                  {formatPrice(provider.startingPrice)}
                </span>
                <a
                  href="#services"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-brand-primary-hover active:scale-95 transition-all"
                >
                  <Calendar className="h-4 w-4" />
                  <span>Request Service</span>
                </a>
              </div>
            )}
          </div>

          {/* Quick Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-6 border-b border-zinc-100">
            <div>
              <span className="text-xs text-brand-muted block">Client Rating</span>
              {provider.reviewsCount > 0 ? (
                <RatingStars rating={provider.rating} reviewsCount={provider.reviewsCount} size="md" />
              ) : (
                <span className="text-sm font-semibold text-brand-text">No reviews yet</span>
              )}
            </div>
            <div>
              <span className="text-xs text-brand-muted block">Completed Jobs</span>
              <span className="text-base font-bold text-brand-text">{provider.completedJobs}</span>
            </div>
            <div>
              <span className="text-xs text-brand-muted block">Services Offered</span>
              <span className="text-base font-bold text-brand-text">{provider.services.length}</span>
            </div>
            <div>
              <span className="text-xs text-brand-muted block">On Servo Since</span>
              <span className="text-base font-bold text-brand-text">{formatMonthYear(provider.memberSince)}</span>
            </div>
          </div>

          <CancellationPolicyNote
            policy={provider.cancellationPolicy}
            lateCancellations={provider.lateCancellations}
            noShows={provider.noShows}
            className="border-b border-zinc-100 py-4"
          />

          {/* Bio */}
          {provider.bio && (
            <div className="pt-6 space-y-3">
              <h2 className="text-base font-bold text-brand-text">About {provider.name}</h2>
              <p className="text-sm text-zinc-700 leading-relaxed max-w-3xl">{provider.bio}</p>
            </div>
          )}

          {/* Specialties */}
          {provider.categories.length > 0 && (
            <div className="pt-6 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-brand-muted">Specialties</h3>
              <div className="flex flex-wrap gap-2">
                {provider.categories.map((category) => (
                  <Link
                    key={category.id}
                    href={`/services?category=${category.slug}`}
                    className="rounded-lg bg-brand-lavender/60 px-3 py-1.5 text-xs font-medium text-brand-primary border border-brand-lavender-border hover:bg-brand-lavender"
                  >
                    {category.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Services */}
        <section id="services" className="mb-8 scroll-mt-24">
          <h2 className="text-lg font-bold text-brand-text mb-4">Services by {provider.name}</h2>
          {provider.services.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {provider.services.map((service) => (
                <ServiceCard key={service.id} service={service} showProvider={false} />
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-zinc-200 bg-white p-8 text-center text-sm text-brand-muted">
              {provider.name} has no services listed right now.
            </p>
          )}
        </section>

        {/* Reviews */}
        <section className="rounded-2xl border border-zinc-200/80 bg-white p-6 sm:p-8 shadow-sm" aria-labelledby="reviews-heading">
          <h2 id="reviews-heading" className="text-lg font-bold text-brand-text mb-4">
            Reviews{provider.reviewsCount > 0 && <span className="text-brand-muted font-semibold"> ({provider.reviewsCount})</span>}
          </h2>
          {provider.recentReviews.length > 0 ? (
            <>
              <ul className="divide-y divide-zinc-100">
                {provider.recentReviews.map((review) => (
                  <li key={review.id} className="py-4 first:pt-0 last:pb-0">
                    <ReviewItem {...review} author={review.customerName} replyAuthor={provider.name} />
                  </li>
                ))}
              </ul>
              <MoreProviderReviews
                providerId={provider.id}
                providerName={provider.name}
                pageSize={RECENT_REVIEWS}
                total={provider.reviewsCount}
              />
            </>
          ) : (
            <div className="flex items-center gap-3 text-sm text-brand-muted">
              <MessageSquareQuote className="h-5 w-5 text-zinc-300" />
              <span>No reviews yet.</span>
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
