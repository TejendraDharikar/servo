import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  CalendarDays,
  ListChecks,
  MapPin,
  MessageSquareQuote,
  ShieldCheck,
  Star,
  Trophy,
  type LucideIcon,
} from "lucide-react";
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
      <main className="container mx-auto max-w-5xl flex-1 px-4 py-10 sm:px-8">
        <div className="mb-6">
          <Link
            href="/providers"
            className="group inline-flex items-center gap-1.5 text-xs font-semibold text-brand-muted transition-colors hover:text-brand-primary"
          >
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
            <span>Back to all providers</span>
          </Link>
        </div>

        {/* Profile card */}
        <div className="relative mb-10 overflow-hidden rounded-[2rem] border border-zinc-200/70 bg-white p-6 shadow-[0_1px_0_#fff_inset,0_40px_80px_-48px_rgb(96_65_165/0.55)] sm:p-10">
          {/* A cover of flowing silk; the photo overlaps its lower edge. */}
          <div aria-hidden className="relative -mx-6 -mt-6 mb-[-3.5rem] h-40 overflow-hidden bg-[#1E1240] sm:-mx-10 sm:-mt-10 sm:h-48">
            <Aurora variant="dark" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1E1240]/50 to-transparent" />
            <div className="absolute inset-0 [background-image:linear-gradient(rgb(255_255_255/0.07)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/0.07)_1px,transparent_1px)] [background-size:36px_36px] [mask-image:linear-gradient(to_left,black,transparent_75%)]" />
          </div>
          <div className="relative flex flex-col items-start gap-6 sm:flex-row">
            {/* Photo, framed by a ring in the brand colours. */}
            <div className="shrink-0 rounded-[1.6rem] bg-gradient-to-br from-brand-primary via-[#8b5cf6] to-[#e07a5f] p-1 shadow-xl shadow-brand-primary/30">
              <div className="relative h-28 w-28 overflow-hidden rounded-[1.35rem] border-4 border-white bg-zinc-100">
                <RemoteImage
                  src={provider.avatarUrl}
                  alt={provider.name}
                  priority
                  sizes="112px"
                  className="object-cover"
                  fallback={<InitialsFallback name={provider.name} className="text-3xl" />}
                />
              </div>
            </div>

            {/* Info: below the cover on wide screens, beside the photo. */}
            <div className="flex-1 space-y-2 sm:pt-16">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-heading text-3xl font-bold tracking-tight text-brand-text sm:text-4xl">{provider.name}</h1>
                {provider.isVerified && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Verified Specialist
                  </span>
                )}
                {/* Phones: top right of the card, over the cover, instead of on a line of its own. */}
                <SaveButton
                  kind="providers"
                  id={provider.id}
                  name={provider.name}
                  variant="labeled"
                  className="ml-auto max-sm:absolute max-sm:top-6 max-sm:right-0"
                />
              </div>

              {provider.profession && (
                <p className="text-base font-semibold text-brand-primary">{provider.profession}</p>
              )}

              {provider.location && (
                <p className="flex items-center gap-1.5 text-sm text-brand-muted">
                  <MapPin className="h-4 w-4 text-zinc-400" />
                  {provider.location}
                </p>
              )}
            </div>

            {/* Quick action */}
            {provider.startingPrice !== null && (
              <div className="w-full rounded-2xl border border-brand-lavender-border bg-gradient-to-br from-brand-lavender/70 to-white p-4 sm:w-auto sm:min-w-44 sm:self-end sm:text-right">
                <span className="block text-xs text-brand-muted">Starting rate</span>
                <span className="mb-3 block font-heading text-3xl font-bold tracking-tight text-brand-text">
                  {formatPrice(provider.startingPrice)}
                </span>
                <a href="#services" className="btn-brand w-full px-5 py-2.5 text-sm">
                  <Calendar className="h-4 w-4" />
                  <span>Request Service</span>
                </a>
              </div>
            )}
          </div>

          {/* Numbers at a glance */}
          <div className="stagger grid grid-cols-2 gap-3 py-8 sm:grid-cols-4 sm:gap-4">
            <ProfileStat icon={Star} label="Client Rating" tone="amber">
              {provider.reviewsCount > 0 ? (
                <RatingStars rating={provider.rating} reviewsCount={provider.reviewsCount} size="md" />
              ) : (
                <span className="text-sm font-semibold text-brand-text">No reviews yet</span>
              )}
            </ProfileStat>
            <ProfileStat icon={Trophy} label="Completed Jobs" tone="emerald" value={String(provider.completedJobs)} />
            <ProfileStat icon={ListChecks} label="Services Offered" value={String(provider.services.length)} />
            <ProfileStat icon={CalendarDays} label="On Servo Since" value={formatMonthYear(provider.memberSince)} />
          </div>

          <CancellationPolicyNote
            policy={provider.cancellationPolicy}
            lateCancellations={provider.lateCancellations}
            noShows={provider.noShows}
            className="rounded-2xl border border-zinc-100 bg-zinc-50/70 px-4 py-3"
          />

          <div className="grid grid-cols-1 gap-8 pt-8 md:grid-cols-[1fr_auto]">
            {/* Bio */}
            {provider.bio && (
              <div className="space-y-3">
                <span className="eyebrow">About</span>
                <h2 className="font-heading text-2xl font-bold tracking-tight text-brand-text">About {provider.name}</h2>
                <p className="max-w-3xl text-[0.95rem] leading-relaxed text-zinc-700">{provider.bio}</p>
              </div>
            )}

            {/* Specialties */}
            {provider.categories.length > 0 && (
              <div className="space-y-3 md:max-w-64">
                <h3 className="text-xs font-bold tracking-wider text-brand-muted uppercase">Specialties</h3>
                <div className="flex flex-wrap gap-2">
                  {provider.categories.map((category) => (
                    <Link
                      key={category.id}
                      href={`/services?category=${category.slug}`}
                      className="lift rounded-full border border-brand-lavender-border bg-brand-lavender/60 px-3.5 py-1.5 text-xs font-semibold text-brand-primary transition-colors hover:bg-brand-primary hover:text-white"
                    >
                      {category.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Services */}
        <section id="services" className="mb-10 scroll-mt-24">
          <span className="eyebrow mb-2">Book a job</span>
          <h2 className="mb-5 font-heading text-2xl font-bold tracking-tight text-brand-text sm:text-3xl">
            Services by {provider.name}
          </h2>
          {provider.services.length > 0 ? (
            <div className="stagger grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {provider.services.map((service) => (
                <ServiceCard key={service.id} service={service} showProvider={false} />
              ))}
            </div>
          ) : (
            <p className="rounded-3xl border border-dashed border-zinc-200 bg-white p-10 text-center text-sm text-brand-muted">
              {provider.name} has no services listed right now.
            </p>
          )}
        </section>

        {/* Reviews */}
        <section
          className="rounded-[2rem] border border-zinc-200/70 bg-white p-6 shadow-[0_24px_48px_-32px_rgb(96_65_165/0.35)] sm:p-10"
          aria-labelledby="reviews-heading"
        >
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="eyebrow mb-2">What customers say</span>
              <h2 id="reviews-heading" className="font-heading text-2xl font-bold tracking-tight text-brand-text sm:text-3xl">
                Reviews{provider.reviewsCount > 0 && <span className="text-brand-muted"> ({provider.reviewsCount})</span>}
              </h2>
            </div>
            {provider.reviewsCount > 0 && (
              <div className="flex items-center gap-3 rounded-2xl bg-amber-50 px-4 py-3">
                <span className="font-heading text-4xl font-bold tracking-tight text-brand-text">{provider.rating.toFixed(1)}</span>
                <span className="text-xs text-brand-muted">
                  <RatingStars rating={provider.rating} showScore={false} size="md" />
                  <span className="mt-0.5 block">out of 5</span>
                </span>
              </div>
            )}
          </div>
          {provider.recentReviews.length > 0 ? (
            <>
              <ul className="divide-y divide-zinc-100">
                {provider.recentReviews.map((review) => (
                  <li key={review.id} className="py-5 first:pt-0 last:pb-0">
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
            <div className="flex items-center gap-3 rounded-2xl border border-dashed border-zinc-200 p-6 text-sm text-brand-muted">
              <MessageSquareQuote className="h-6 w-6 text-zinc-300" />
              <span>No reviews yet.</span>
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}

const TONES = {
  brand: "from-brand-primary to-[#8b5cf6] shadow-brand-primary/30",
  amber: "from-amber-400 to-orange-400 shadow-amber-400/30",
  emerald: "from-emerald-400 to-teal-500 shadow-emerald-500/30",
} as const;

/** One of the numbers under the profile: an icon on a gradient tile that leans towards the mouse. */
function ProfileStat({
  icon: Icon,
  label,
  value,
  tone = "brand",
  children,
}: {
  icon: LucideIcon;
  label: string;
  value?: string;
  tone?: keyof typeof TONES;
  children?: React.ReactNode;
}) {
  return (
    <div data-tilt="6" className="lift tilt-glare rounded-2xl border border-zinc-200/70 bg-white p-4 shadow-xs">
      <span className={`mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md ${TONES[tone]}`}>
        <Icon className="h-4.5 w-4.5" aria-hidden />
      </span>
      <span className="block text-xs text-brand-muted">{label}</span>
      {children ?? <span className="font-heading text-xl font-bold tracking-tight text-brand-text">{value}</span>}
    </div>
  );
}
