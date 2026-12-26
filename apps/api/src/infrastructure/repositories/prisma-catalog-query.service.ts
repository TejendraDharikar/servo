import { prisma, type Prisma } from "@servo/database";
import { publicListingWhere } from "./prisma-rental-query.service.js";
import type {
  HighlightsDto,
  SitemapDto,
  CategoryDto,
  Paginated,
  ProviderDetailDto,
  ProviderReviewDto,
  ProviderSummaryDto,
  ServiceDto,
} from "@servo/contracts";
import type {
  CatalogQueryService,
  ProviderFilters,
  ServiceFilters,
} from "../../application/ports/catalog-query.port.js";

import { countProviderLateCancellations, countProviderNoShows } from "./prisma-booking-query.service.js";

const contains = (value: string) => ({ contains: value, mode: "insensitive" as const });

const serviceInclude = {
  category: { select: { id: true, name: true, slug: true } },
  provider: {
    select: {
      id: true,
      location: true,
      avatarUrl: true,
      isVerified: true,
      cancellationPolicy: true,
      user: { select: { name: true } },
    },
  },
  hours: { select: { weekday: true, startMinute: true, endMinute: true }, orderBy: [{ weekday: "asc" }, { startMinute: "asc" }] },
} satisfies Prisma.ServiceInclude;

type ServiceRecord = Prisma.ServiceGetPayload<{ include: typeof serviceInclude }>;

export const providerSummaryInclude = {
  user: { select: { name: true, createdAt: true } },
  services: {
    where: { isActive: true },
    orderBy: { createdAt: "asc" },
    select: { name: true, category: { select: { id: true, name: true, slug: true } } },
  },
} satisfies Prisma.ProviderInclude;

type ProviderSummaryRecord = Prisma.ProviderGetPayload<{ include: typeof providerSummaryInclude }>;

function toServiceDto(record: ServiceRecord): ServiceDto {
  return {
    id: record.id,
    name: record.name,
    description: record.description,
    price: Number(record.price),
    durationMinutes: record.durationMinutes,
    imageUrl: record.imageUrl,
    isActive: record.isActive,
    hours: record.hours.length > 0 ? record.hours : null,
    rating: record.rating,
    reviewsCount: record.reviewsCount,
    category: record.category,
    provider: {
      id: record.provider.id,
      name: record.provider.user.name,
      location: record.provider.location,
      avatarUrl: record.provider.avatarUrl,
      isVerified: record.provider.isVerified,
      cancellationPolicy: record.provider.cancellationPolicy,
    },
    createdAt: record.createdAt.toISOString(),
  };
}

export function toProviderSummaryDto(record: ProviderSummaryRecord): ProviderSummaryDto {
  const categories = new Map(record.services.map((s) => [s.category.id, s.category]));
  return {
    id: record.id,
    name: record.user.name,
    profession: record.profession,
    bio: record.bio,
    avatarUrl: record.avatarUrl,
    location: record.location,
    isVerified: record.isVerified,
    rating: record.rating,
    reviewsCount: record.reviewsCount,
    completedJobs: record.completedJobs,
    startingPrice: record.startingPrice === null ? null : Number(record.startingPrice),
    servicesOffered: record.services.map((s) => s.name),
    categories: [...categories.values()],
  };
}

const reviewInclude = {
  customer: { select: { name: true } },
  booking: { select: { service: { select: { name: true } } } },
} satisfies Prisma.ReviewInclude;

function toProviderReviewDto(
  record: Prisma.ReviewGetPayload<{ include: typeof reviewInclude }>,
): ProviderReviewDto {
  return {
    id: record.id,
    rating: record.rating,
    comment: record.comment,
    customerName: record.customer.name,
    serviceName: record.booking.service.name,
    createdAt: record.createdAt.toISOString(),
    editedAt: record.editedAt?.toISOString() ?? null,
    reply: record.reply,
    repliedAt: record.repliedAt?.toISOString() ?? null,
  };
}

/** "Priya Raman" -> "Priya R.": enough for a public quote, without the full name. */
function shortName(name: string): string {
  const [first, ...rest] = name.trim().split(/\s+/);
  const last = rest.at(-1);
  return last ? `${first} ${last[0].toUpperCase()}.` : first;
}

function paginate<T>(items: T[], total: number, page: number, limit: number): Paginated<T> {
  return { items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

const serviceOrderBy: Record<NonNullable<ServiceFilters["sort"]>, Prisma.ServiceOrderByWithRelationInput[]> = {
  rating: [{ rating: "desc" }, { reviewsCount: "desc" }],
  popular: [{ reviewsCount: "desc" }, { rating: "desc" }],
  "price-asc": [{ price: "asc" }],
  "price-desc": [{ price: "desc" }],
  newest: [{ createdAt: "desc" }],
};

const providerOrderBy: Record<NonNullable<ProviderFilters["sort"]>, Prisma.ProviderOrderByWithRelationInput[]> = {
  rating: [{ rating: "desc" }, { reviewsCount: "desc" }],
  reviews: [{ reviewsCount: "desc" }],
  jobs: [{ completedJobs: "desc" }],
  "price-asc": [{ startingPrice: { sort: "asc", nulls: "last" } }],
};

export class PrismaCatalogQueryService implements CatalogQueryService {
  async listCategories(): Promise<CategoryDto[]> {
    const categories = await prisma.category.findMany({
      where: { isHidden: false },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { services: { where: { isActive: true } } } } },
    });
    return categories.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description,
      iconName: c.iconName,
      serviceCount: c._count.services,
    }));
  }

  async listServices(filters: ServiceFilters): Promise<Paginated<ServiceDto>> {
    const { query, category, providerId, location, minPrice, maxPrice, minRating, sort, page, limit } = filters;

    const where: Prisma.ServiceWhereInput = {
      isActive: true,
      ...(query && {
        OR: [
          { name: contains(query) },
          { description: contains(query) },
          { category: { name: contains(query) } },
        ],
      }),
      ...(category && { category: { slug: category } }),
      ...(providerId && { providerId }),
      ...(location && { provider: { location: contains(location) } }),
      ...((minPrice !== undefined || maxPrice !== undefined) && {
        price: {
          ...(minPrice !== undefined && { gte: minPrice }),
          ...(maxPrice !== undefined && { lte: maxPrice }),
        },
      }),
      ...(minRating !== undefined && { rating: { gte: minRating } }),
    };

    const [records, total] = await prisma.$transaction([
      prisma.service.findMany({
        where,
        include: serviceInclude,
        // id as a final tiebreaker keeps pagination stable
        orderBy: [...serviceOrderBy[sort ?? "rating"], { id: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.service.count({ where }),
    ]);

    return paginate(records.map(toServiceDto), total, page, limit);
  }

  async getService(id: string, options: { includeInactive?: boolean } = {}): Promise<ServiceDto | null> {
    const record = await prisma.service.findFirst({
      where: { id, ...(options.includeInactive ? {} : { isActive: true }) },
      include: serviceInclude,
    });
    return record ? toServiceDto(record) : null;
  }

  async listProviders(filters: ProviderFilters): Promise<Paginated<ProviderSummaryDto>> {
    const { query, category, location, maxPrice, minRating, verified, sort, page, limit } = filters;

    const where: Prisma.ProviderWhereInput = {
      // Only providers with something bookable show up in discovery.
      services: {
        some: {
          isActive: true,
          ...(category && { category: { slug: category } }),
          ...(maxPrice !== undefined && { price: { lte: maxPrice } }),
        },
      },
      ...(query && {
        OR: [
          { user: { name: contains(query) } },
          { profession: contains(query) },
          { bio: contains(query) },
          { services: { some: { isActive: true, name: contains(query) } } },
        ],
      }),
      ...(location && { location: contains(location) }),
      ...(minRating !== undefined && { rating: { gte: minRating } }),
      ...(verified && { isVerified: true }),
    };

    const [records, total] = await prisma.$transaction([
      prisma.provider.findMany({
        where,
        include: providerSummaryInclude,
        orderBy: [...providerOrderBy[sort ?? "rating"], { id: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.provider.count({ where }),
    ]);

    return paginate(records.map(toProviderSummaryDto), total, page, limit);
  }

  async getProvider(id: string, options: { includeInactive?: boolean } = {}): Promise<ProviderDetailDto | null> {
    // A deleted account's profile is gone for the public; its owner can't sign in to see it.
    const record = await prisma.provider.findFirst({
      where: { id, ...(options.includeInactive ? {} : { user: { deletedAt: null } }) },
      include: {
        ...providerSummaryInclude,
        reviews: { orderBy: [{ createdAt: "desc" }, { id: "asc" }], take: 5, include: reviewInclude },
      },
    });
    if (!record) return null;

    const [services, lateCancellations, noShows] = await Promise.all([
      prisma.service.findMany({
        where: { providerId: id, ...(options.includeInactive ? {} : { isActive: true }) },
        include: serviceInclude,
        orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
      }),
      countProviderLateCancellations(id),
      countProviderNoShows(id),
    ]);

    return {
      ...toProviderSummaryDto(record),
      services: services.map(toServiceDto),
      recentReviews: record.reviews.map(toProviderReviewDto),
      memberSince: record.user.createdAt.toISOString(),
      cancellationPolicy: record.cancellationPolicy,
      lateCancellations,
      noShows,
    };
  }

  async getSitemap(limit: number): Promise<SitemapDto> {
    const [providers, rooms] = await Promise.all([
      prisma.provider.findMany({
        where: { services: { some: { isActive: true } }, user: { deletedAt: null } },
        select: { id: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: limit,
      }),
      prisma.roomListing.findMany({
        where: publicListingWhere,
        select: { id: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: limit,
      }),
    ]);
    const page = (r: { id: string; updatedAt: Date }) => ({ id: r.id, updatedAt: r.updatedAt.toISOString() });
    return { providers: providers.map(page), rooms: rooms.map(page) };
  }

  async getHighlights(reviewsLimit: number): Promise<HighlightsDto> {
    const [summary, jobs, providersCount, roomsCount, recent] = await Promise.all([
      prisma.review.aggregate({ _avg: { rating: true }, _count: { _all: true } }),
      prisma.booking.count({ where: { status: "COMPLETED" } }),
      prisma.provider.count({ where: { services: { some: { isActive: true } } } }),
      prisma.roomListing.count({ where: publicListingWhere }),
      prisma.review.findMany({
        where: { rating: { gte: 4 }, comment: { not: null } },
        include: { ...reviewInclude, provider: { select: { id: true, user: { select: { name: true } } } } },
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        take: reviewsLimit,
      }),
    ]);
    const average = summary._avg.rating;
    return {
      averageRating: average === null ? 0 : Math.round(average * 10) / 10,
      reviewsCount: summary._count._all,
      completedJobs: jobs,
      providersCount,
      roomsCount,
      recentReviews: recent.map((r) => ({
        ...toProviderReviewDto(r),
        customerName: shortName(r.customer.name),
        providerId: r.provider.id,
        providerName: r.provider.user.name,
      })),
    };
  }

  async listProviderReviews(
    providerId: string,
    { page, limit }: { page: number; limit: number },
  ): Promise<Paginated<ProviderReviewDto> | null> {
    const exists = await prisma.provider.count({ where: { id: providerId } });
    if (!exists) return null;

    const [records, total] = await prisma.$transaction([
      prisma.review.findMany({
        where: { providerId },
        include: reviewInclude,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.review.count({ where: { providerId } }),
    ]);
    return paginate(records.map(toProviderReviewDto), total, page, limit);
  }
}
