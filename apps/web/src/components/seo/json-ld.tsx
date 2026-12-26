import type { ProviderDetailDto, RoomListingDto } from "@servo/contracts";
import { ROOM_TYPE_LABEL } from "@/lib/rentals";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

type Thing = Record<string, unknown>;

/**
 * Structured data for search engines (schema.org, as JSON-LD). It lets results show a site
 * search box, star ratings and prices. "<" is escaped so text from users can't close the tag.
 */
export function JsonLd({ data }: { data: Thing | Thing[] }) {
  const json = JSON.stringify(Array.isArray(data) ? data : { "@context": "https://schema.org", ...data });
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json.replace(/</g, "\\u003c") }} />;
}

const absolute = (path: string) => (/^https?:\/\//.test(path) ? path : `${SITE_URL}${path}`);

/** The site itself, with the search box Google can show under the result. */
export function siteJsonLd(): Thing[] {
  const organization = {
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: SITE_NAME,
    url: SITE_URL,
    logo: absolute("/icon.svg"),
    description: SITE_DESCRIPTION,
  };
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_NAME,
      url: SITE_URL,
      description: SITE_DESCRIPTION,
      publisher: { "@id": organization["@id"] },
      potentialAction: {
        "@type": "SearchAction",
        target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/services?query={search_term_string}` },
        "query-input": "required name=search_term_string",
      },
    },
    { "@context": "https://schema.org", ...organization },
  ];
}

/** "Home › Pros › Jane Doe": shown in place of the bare URL in results. */
export function breadcrumbJsonLd(trail: { name: string; path: string }[]): Thing {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((crumb, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: crumb.name,
      item: absolute(crumb.path),
    })),
  };
}

/** Ratings only count with at least one real review; Google rejects a rating of 0. */
function rating(value: number, count: number): Thing | undefined {
  if (count < 1) return undefined;
  return { "@type": "AggregateRating", ratingValue: value.toFixed(1), reviewCount: count, bestRating: 5, worstRating: 1 };
}

/** A pro's profile: who they are, where, what they charge and what customers said. */
export function providerJsonLd(provider: ProviderDetailDto): Thing {
  const url = absolute(`/providers/${provider.id}`);
  return {
    "@type": "ProfessionalService",
    "@id": url,
    name: provider.name,
    url,
    description: provider.bio ?? undefined,
    image: provider.avatarUrl ?? undefined,
    ...(provider.location && { areaServed: provider.location, address: { "@type": "PostalAddress", addressLocality: provider.location } }),
    aggregateRating: rating(provider.rating, provider.reviewsCount),
    priceRange: provider.startingPrice !== null ? `From $${provider.startingPrice}` : undefined,
    review: provider.recentReviews
      .filter((r) => r.comment)
      .map((r) => ({
        "@type": "Review",
        author: { "@type": "Person", name: r.customerName },
        datePublished: r.createdAt.slice(0, 10),
        reviewBody: r.comment,
        reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5, worstRating: 1 },
      })),
    makesOffer: provider.services
      .filter((s) => s.isActive)
      .map((s) => ({
        "@type": "Offer",
        price: s.price,
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
        url: absolute(`/services/${s.id}/book`),
        itemOffered: {
          "@type": "Service",
          name: s.name,
          description: s.description ?? undefined,
          category: s.category.name,
          image: s.imageUrl ?? undefined,
          aggregateRating: rating(s.rating, s.reviewsCount),
        },
      })),
  };
}

/** A room to rent: an offer of the place, at a price per month or per night. */
export function roomJsonLd(room: RoomListingDto): Thing {
  const url = absolute(`/rooms/${room.id}`);
  const photos = room.photos ?? (room.photoUrl ? [room.photoUrl] : []);
  return {
    "@type": "Offer",
    "@id": url,
    url,
    name: room.title,
    price: room.price,
    priceCurrency: "USD",
    availabilityStarts: room.availableFrom,
    priceSpecification: {
      "@type": "UnitPriceSpecification",
      price: room.price,
      priceCurrency: "USD",
      unitCode: room.stayType === "MONTHLY" ? "MON" : "DAY",
    },
    itemOffered: {
      "@type": room.roomType === "ENTIRE_PLACE" ? "Accommodation" : "Room",
      name: room.title,
      description: room.description,
      additionalType: ROOM_TYPE_LABEL[room.roomType],
      image: photos.length ? photos : undefined,
      address: { "@type": "PostalAddress", addressLocality: room.area },
      aggregateRating: rating(room.rating, room.reviewsCount),
    },
  };
}
