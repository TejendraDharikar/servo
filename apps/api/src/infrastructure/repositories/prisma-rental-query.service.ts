import { prisma, type Prisma } from "@servo/database";
import type {
  HostListingDto,
  HostProfileDto,
  Paginated,
  RenterReputationDto,
  RoomListingDto,
  RoomReviewDto,
  StayReviewDto,
} from "@servo/contracts";
import type {
  ListingFilters,
  RentalFilters,
  RentalQueryService,
  RentalView,
} from "../../application/ports/rental-query.port.js";
import { RentalStatus, type RoomType, type StayType } from "../../domain/enums/rental.enum.js";
import { parseCalendarDate, toCalendarString } from "../../domain/values/calendar-date.js";

const OPEN_STATUSES = [RentalStatus.PENDING, RentalStatus.ACCEPTED, RentalStatus.ACTIVE];
const CLOSED_STATUSES = [RentalStatus.DECLINED, RentalStatus.ENDED, RentalStatus.CANCELLED];

export const listingInclude = {
  host: {
    select: {
      id: true,
      about: true,
      isVerified: true,
      suspendedAt: true,
      suspensionReason: true,
      user: { select: { name: true, createdAt: true } },
    },
  },
} satisfies Prisma.RoomListingInclude;

/** Rooms anyone can find: shown by the host, and not taken down by an admin. */
export const publicListingWhere = {
  isActive: true,
  suspendedAt: null,
  host: { suspendedAt: null },
} satisfies Prisma.RoomListingWhereInput;

type ListingRecord = Prisma.RoomListingGetPayload<{ include: typeof listingInclude }>;

type RatingStats = { rating: number; reviewsCount: number };
const NO_REVIEWS: RatingStats = { rating: 0, reviewsCount: 0 };

/** Renter reviews that anyone can see now. */
export const publishedRoomReviews = (): Prisma.StayReviewWhereInput => ({ author: "RENTER", publishedAt: { lte: new Date() } });

export const roundRating = (average: number | null) => (average === null ? 0 : Math.round(average * 100) / 100);

/**
 * Ratings for these rooms and their hosts, from published renter reviews. Computed when read
 * (not stored), because reviews become public on a timer when the window closes.
 */
export async function ratingsFor(records: { id: string; hostId: string }[]) {
  if (records.length === 0) return { rooms: new Map<string, RatingStats>(), hosts: new Map<string, RatingStats>() };
  const [rooms, hosts] = await Promise.all([
    prisma.stayReview.groupBy({
      by: ["listingId"],
      where: { ...publishedRoomReviews(), listingId: { in: records.map((r) => r.id) } },
      _avg: { rating: true },
      _count: { _all: true },
    }),
    prisma.stayReview.groupBy({
      by: ["hostId"],
      where: { ...publishedRoomReviews(), hostId: { in: [...new Set(records.map((r) => r.hostId))] } },
      _avg: { rating: true },
      _count: { _all: true },
    }),
  ]);
  const stats = (g: { _avg: { rating: number | null }; _count: { _all: number } }) => ({
    rating: roundRating(g._avg.rating),
    reviewsCount: g._count._all,
  });
  return {
    rooms: new Map(rooms.map((g) => [g.listingId, stats(g)])),
    hosts: new Map(hosts.map((g) => [g.hostId, stats(g)])),
  };
}

type Ratings = Awaited<ReturnType<typeof ratingsFor>>;

export function toListingDto(record: ListingRecord, ratings: Ratings): RoomListingDto {
  const room = ratings.rooms.get(record.id) ?? NO_REVIEWS;
  const host = ratings.hosts.get(record.hostId) ?? NO_REVIEWS;
  return {
    id: record.id,
    title: record.title,
    description: record.description,
    area: record.area,
    roomType: record.roomType as RoomType,
    stayType: record.stayType as StayType,
    price: Number(record.price),
    deposit: record.deposit === null ? null : Number(record.deposit),
    availableFrom: toCalendarString(record.availableFrom),
    minStay: record.minStay,
    furnished: record.furnished,
    houseRules: record.houseRules,
    photoUrl: record.photos[0] ?? null,
    photos: record.photos,
    isActive: record.isActive,
    takenDown: record.suspendedAt !== null || record.host.suspendedAt !== null,
    rating: room.rating,
    reviewsCount: room.reviewsCount,
    host: {
      id: record.host.id,
      name: record.host.user.name,
      about: record.host.about,
      isVerified: record.host.isVerified,
      memberSince: record.host.user.createdAt.toISOString(),
      rating: host.rating,
      reviewsCount: host.reviewsCount,
    },
    createdAt: record.createdAt.toISOString(),
  };
}

export const hostListingInclude = {
  ...listingInclude,
  _count: { select: { rentals: { where: { status: RentalStatus.PENDING } } } },
} satisfies Prisma.RoomListingInclude;

export type HostListingRecord = Prisma.RoomListingGetPayload<{ include: typeof hostListingInclude }>;

export function toHostListingDto(record: HostListingRecord, ratings: Ratings): HostListingDto {
  return {
    ...toListingDto(record, ratings),
    address: record.address,
    pendingRequests: record._count.rentals,
    // The room's own takedown reason first; otherwise the host's suspension covers it.
    takenDownReason: record.suspendedAt
      ? record.suspensionReason
      : record.host.suspendedAt
        ? record.host.suspensionReason
        : null,
  };
}

const rentalInclude = {
  listing: { select: { id: true, title: true, area: true, address: true, roomType: true, photos: true } },
  host: { select: { id: true, userId: true, user: { select: { name: true, phone: true } } } },
  renter: { select: { id: true, name: true, phone: true } },
  reviews: { select: { id: true, author: true, rating: true, comment: true, createdAt: true, publishedAt: true } },
} satisfies Prisma.RentalRequestInclude;

function toStayReviewDto(review: {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: Date;
  publishedAt: Date;
}): StayReviewDto {
  return {
    id: review.id,
    rating: review.rating,
    comment: review.comment,
    createdAt: review.createdAt.toISOString(),
    publishedAt: review.publishedAt.toISOString(),
  };
}

/** "Priya Raman" -> "Priya R." */
export function shortName(name: string): string {
  const [first, ...rest] = name.trim().split(/\s+/);
  const last = rest.at(-1);
  return last ? `${first} ${last[0].toUpperCase()}.` : first;
}

type RentalRecord = Prisma.RentalRequestGetPayload<{ include: typeof rentalInclude }>;

/** Number of months or nights, from the stored days. */
function units(record: RentalRecord): number {
  const start = record.startDate;
  const end = record.endDate;
  if (record.stayType === "NIGHTLY") return Math.round((end.getTime() - start.getTime()) / 86_400_000);
  return (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + (end.getUTCMonth() - start.getUTCMonth());
}

function toRentalView(record: RentalRecord): RentalView {
  const { listing } = record;
  return {
    id: record.id,
    status: record.status as RentalStatus,
    stayType: record.stayType as StayType,
    startDate: toCalendarString(record.startDate),
    endDate: toCalendarString(record.endDate),
    units: units(record),
    price: Number(record.price),
    total: Number(record.total),
    message: record.message,
    listing: {
      id: listing.id,
      title: listing.title,
      area: listing.area,
      roomType: listing.roomType as RoomType,
      photoUrl: listing.photos[0] ?? null,
    },
    deposit: record.deposit === null ? null : Number(record.deposit),
    houseRules: record.houseRules,
    address: listing.address,
    host: { id: record.host.id, userId: record.host.userId, name: record.host.user.name, phone: record.host.user.phone },
    renter: record.renter,
    endedAt: record.endedAt?.toISOString() ?? null,
    reviews: {
      RENTER: (() => {
        const r = record.reviews.find((x) => x.author === "RENTER");
        return r ? toStayReviewDto(r) : null;
      })(),
      HOST: (() => {
        const r = record.reviews.find((x) => x.author === "HOST");
        return r ? toStayReviewDto(r) : null;
      })(),
    },
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

/*
 * Lists run the page and the count side by side, not in a batch $transaction: inside one,
 * Prisma's pg adapter sends the nested-include queries concurrently on a single connection
 * (a pg deprecation warning today, an error in pg 9). A count that's off by a row for a
 * moment is harmless here.
 */
export function paginate<T>(items: T[], total: number, page: number, limit: number): Paginated<T> {
  return { items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export class PrismaRentalQueryService implements RentalQueryService {
  async getHostProfile(userId: string): Promise<HostProfileDto | null> {
    const record = await prisma.hostProfile.findUnique({
      where: { userId },
      include: { user: { select: { phone: true } }, _count: { select: { listings: true } } },
    });
    if (!record) return null;
    return {
      id: record.id,
      about: record.about,
      phone: record.user.phone ?? "",
      isVerified: record.isVerified,
      listingsCount: record._count.listings,
      suspendedAt: record.suspendedAt?.toISOString() ?? null,
      suspensionReason: record.suspensionReason,
      createdAt: record.createdAt.toISOString(),
    };
  }

  async searchListings(filters: ListingFilters): Promise<Paginated<RoomListingDto>> {
    const { area, stayType, roomType, minPrice, maxPrice, moveIn, furnished, sort, page, limit } = filters;
    const moveInDate = moveIn ? parseCalendarDate(moveIn) : null;
    const where: Prisma.RoomListingWhereInput = {
      ...publicListingWhere,
      ...(area ? { area: { contains: area, mode: "insensitive" } } : {}),
      ...(stayType ? { stayType } : {}),
      ...(roomType ? { roomType } : {}),
      ...(furnished !== undefined ? { furnished } : {}),
      ...(minPrice !== undefined || maxPrice !== undefined
        ? { price: { ...(minPrice !== undefined ? { gte: minPrice } : {}), ...(maxPrice !== undefined ? { lte: maxPrice } : {}) } }
        : {}),
      ...(moveInDate ? { availableFrom: { lte: moveInDate } } : {}),
    };
    const orderBy: Prisma.RoomListingOrderByWithRelationInput[] =
      sort === "price-asc"
        ? [{ price: "asc" }, { id: "asc" }]
        : sort === "price-desc"
          ? [{ price: "desc" }, { id: "asc" }]
          : [{ createdAt: "desc" }, { id: "asc" }];

    const [records, total] = await Promise.all([
      prisma.roomListing.findMany({ where, include: listingInclude, orderBy, skip: (page - 1) * limit, take: limit }),
      prisma.roomListing.count({ where }),
    ]);
    const ratings = await ratingsFor(records);
    return paginate(
      records.map((r) => toListingDto(r, ratings)),
      total,
      page,
      limit,
    );
  }

  async getListing(id: string): Promise<RoomListingDto | null> {
    const record = await prisma.roomListing.findUnique({ where: { id }, include: listingInclude });
    return record ? toListingDto(record, await ratingsFor([record])) : null;
  }

  async listHostListings(hostId: string): Promise<HostListingDto[]> {
    const records = await prisma.roomListing.findMany({
      where: { hostId },
      include: hostListingInclude,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    });
    const ratings = await ratingsFor(records);
    return records.map((r) => toHostListingDto(r, ratings));
  }

  async getHostListing(id: string): Promise<HostListingDto | null> {
    const record = await prisma.roomListing.findUnique({ where: { id }, include: hostListingInclude });
    return record ? toHostListingDto(record, await ratingsFor([record])) : null;
  }

  async getRental(id: string): Promise<RentalView | null> {
    const record = await prisma.rentalRequest.findUnique({ where: { id }, include: rentalInclude });
    return record ? toRentalView(record) : null;
  }

  listForRenter(renterId: string, filters: RentalFilters): Promise<Paginated<RentalView>> {
    return this.listRentals({ renterId }, filters);
  }

  listForHost(hostId: string, filters: RentalFilters): Promise<Paginated<RentalView>> {
    return this.listRentals({ hostId }, filters);
  }

  async listRoomReviews(
    listingId: string,
    { page, limit }: { page: number; limit: number },
  ): Promise<Paginated<RoomReviewDto> | null> {
    const room = await prisma.roomListing.findFirst({ where: { id: listingId, ...publicListingWhere }, select: { id: true } });
    if (!room) return null;
    const where: Prisma.StayReviewWhereInput = { ...publishedRoomReviews(), listingId };
    const [records, total] = await Promise.all([
      prisma.stayReview.findMany({
        where,
        include: { renter: { select: { name: true } }, rental: { select: { startDate: true } } },
        orderBy: [{ publishedAt: "desc" }, { id: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.stayReview.count({ where }),
    ]);
    const items = records.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      authorName: shortName(r.renter.name),
      stayedFrom: toCalendarString(r.rental.startDate),
      publishedAt: r.publishedAt.toISOString(),
    }));
    return paginate(items, total, page, limit);
  }

  async getRenterReputation(renterId: string): Promise<RenterReputationDto> {
    const where: Prisma.StayReviewWhereInput = { renterId, author: "HOST", publishedAt: { lte: new Date() } };
    const [summary, recent, staysCount] = await Promise.all([
      prisma.stayReview.aggregate({ where, _avg: { rating: true }, _count: { _all: true } }),
      prisma.stayReview.findMany({
        where,
        include: { host: { select: { user: { select: { name: true } } } } },
        orderBy: [{ publishedAt: "desc" }, { id: "asc" }],
        take: 3,
      }),
      prisma.rentalRequest.count({ where: { renterId, status: RentalStatus.ENDED } }),
    ]);
    return {
      rating: roundRating(summary._avg.rating),
      reviewsCount: summary._count._all,
      staysCount,
      recent: recent.map((r) => ({
        id: r.id,
        rating: r.rating,
        comment: r.comment,
        hostName: shortName(r.host.user.name),
        publishedAt: r.publishedAt.toISOString(),
      })),
    };
  }

  /** "upcoming" = still open, soonest move-in first. "past" = closed, most recent first. */
  private async listRentals(
    owner: Prisma.RentalRequestWhereInput,
    { scope, page, limit }: RentalFilters,
  ): Promise<Paginated<RentalView>> {
    const statuses = scope === "upcoming" ? OPEN_STATUSES : scope === "past" ? CLOSED_STATUSES : undefined;
    const where: Prisma.RentalRequestWhereInput = { ...owner, ...(statuses ? { status: { in: statuses } } : {}) };
    const direction = scope === "upcoming" ? "asc" : "desc";
    const [records, total] = await Promise.all([
      prisma.rentalRequest.findMany({
        where,
        include: rentalInclude,
        orderBy: [{ startDate: direction }, { id: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.rentalRequest.count({ where }),
    ]);
    return paginate(records.map(toRentalView), total, page, limit);
  }
}
