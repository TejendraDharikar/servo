import { prisma, type Prisma } from "@servo/database";
import type {
  AdminActionDto,
  AdminActionType,
  AdminCategoriesDto,
  AdminCategoryDto,
  AdminHostDetailDto,
  AdminHostDto,
  AdminHostFilter,
  AdminProviderDetailDto,
  AdminProviderDto,
  AdminProviderFilter,
  AdminReportDto,
  AdminRoomDto,
  AdminSummaryDto,
  Paginated,
  ReportQueueFilter,
  ReportReason,
  ReportStatus,
  ReportedRoomDto,
} from "@servo/contracts";
import type { AdminQueryService } from "../../application/ports/admin.port.js";
import { RentalStatus } from "../../domain/enums/rental.enum.js";
import {
  hostListingInclude,
  paginate,
  publishedRoomReviews,
  ratingsFor,
  roundRating,
  toHostListingDto,
} from "./prisma-rental-query.service.js";

const OPEN = "OPEN" as const;

const CATEGORY_ACTIONS = [
  "CREATE_CATEGORY",
  "UPDATE_CATEGORY",
  "HIDE_CATEGORY",
  "SHOW_CATEGORY",
  "DELETE_CATEGORY",
  "REORDER_CATEGORIES",
] as const satisfies AdminActionType[];

const adminCategoryInclude = {
  _count: { select: { services: true } },
} satisfies Prisma.CategoryInclude;

async function toAdminCategories(
  records: Prisma.CategoryGetPayload<{ include: typeof adminCategoryInclude }>[],
): Promise<AdminCategoryDto[]> {
  const active = await prisma.service.groupBy({
    by: ["categoryId"],
    where: { isActive: true, categoryId: { in: records.map((r) => r.id) } },
    _count: true,
  });
  const activeBy = new Map(active.map((a) => [a.categoryId, a._count]));
  return records.map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    description: r.description,
    iconName: r.iconName,
    sortOrder: r.sortOrder,
    isHidden: r.isHidden,
    servicesCount: r._count.services,
    activeServicesCount: activeBy.get(r.id) ?? 0,
  }));
}

const adminHostInclude = {
  user: { select: { name: true, email: true, phone: true, createdAt: true } },
  _count: { select: { listings: true } },
} satisfies Prisma.HostProfileInclude;

type AdminHostRecord = Prisma.HostProfileGetPayload<{ include: typeof adminHostInclude }>;

const HISTORY_LIMIT = 50;

function toActionDto(record: {
  id: string;
  type: string;
  note: string | null;
  createdAt: Date;
  admin: { name: string };
}): AdminActionDto {
  return {
    id: record.id,
    type: record.type as AdminActionType,
    adminName: record.admin.name,
    note: record.note,
    createdAt: record.createdAt.toISOString(),
  };
}

function history(where: Prisma.AdminActionWhereInput): Promise<AdminActionDto[]> {
  return prisma.adminAction
    .findMany({
      where,
      include: { admin: { select: { name: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      take: HISTORY_LIMIT,
    })
    .then((rows) => rows.map(toActionDto));
}

/** Host rows plus the numbers an admin weighs: completed stays, rating and open reports. */
async function toAdminHosts(records: AdminHostRecord[]): Promise<AdminHostDto[]> {
  if (records.length === 0) return [];
  const ids = records.map((r) => r.id);
  const [stays, ratings, rooms] = await Promise.all([
    prisma.rentalRequest.groupBy({
      by: ["hostId"],
      where: { hostId: { in: ids }, status: RentalStatus.ENDED },
      _count: { _all: true },
    }),
    prisma.stayReview.groupBy({
      by: ["hostId"],
      where: { ...publishedRoomReviews(), hostId: { in: ids } },
      _avg: { rating: true },
      _count: { _all: true },
    }),
    prisma.roomListing.findMany({
      where: { hostId: { in: ids } },
      select: { hostId: true, _count: { select: { reports: { where: { status: OPEN } } } } },
    }),
  ]);
  const staysBy = new Map(stays.map((g) => [g.hostId, g._count._all]));
  const ratingBy = new Map(ratings.map((g) => [g.hostId, g]));
  const reportsBy = new Map<string, number>();
  for (const room of rooms) reportsBy.set(room.hostId, (reportsBy.get(room.hostId) ?? 0) + room._count.reports);

  return records.map((r) => {
    const rating = ratingBy.get(r.id);
    return {
      id: r.id,
      userId: r.userId,
      name: r.user.name,
      email: r.user.email,
      phone: r.user.phone,
      about: r.about,
      isVerified: r.isVerified,
      verifiedAt: r.verifiedAt?.toISOString() ?? null,
      suspendedAt: r.suspendedAt?.toISOString() ?? null,
      suspensionReason: r.suspensionReason,
      memberSince: r.user.createdAt.toISOString(),
      hostSince: r.createdAt.toISOString(),
      listingsCount: r._count.listings,
      endedStays: staysBy.get(r.id) ?? 0,
      rating: roundRating(rating?._avg.rating ?? null),
      reviewsCount: rating?._count._all ?? 0,
      openReports: reportsBy.get(r.id) ?? 0,
    };
  });
}

function hostWhere(filter: AdminHostFilter, query: string | undefined): Prisma.HostProfileWhereInput {
  const byFilter: Prisma.HostProfileWhereInput =
    filter === "unverified"
      ? { isVerified: false, suspendedAt: null }
      : filter === "verified"
        ? { isVerified: true }
        : filter === "suspended"
          ? { suspendedAt: { not: null } }
          : {};
  const text = query?.trim();
  return text
    ? {
        ...byFilter,
        user: {
          OR: [{ name: { contains: text, mode: "insensitive" } }, { email: { contains: text, mode: "insensitive" } }],
        },
      }
    : byFilter;
}

const adminProviderInclude = {
  user: { select: { name: true, email: true, phone: true, createdAt: true } },
  _count: { select: { services: true } },
} satisfies Prisma.ProviderInclude;

type AdminProviderRecord = Prisma.ProviderGetPayload<{ include: typeof adminProviderInclude }>;

/** Offering at least one service: a pro with nothing on offer has nothing to verify yet. */
const OFFERING: Prisma.ProviderWhereInput = { services: { some: { isActive: true } } };

async function toAdminProviders(records: AdminProviderRecord[]): Promise<AdminProviderDto[]> {
  if (records.length === 0) return [];
  const active = await prisma.service.groupBy({
    by: ["providerId"],
    where: { providerId: { in: records.map((r) => r.id) }, isActive: true },
    _count: { _all: true },
  });
  const activeBy = new Map(active.map((g) => [g.providerId, g._count._all]));
  return records.map((r) => ({
    id: r.id,
    userId: r.userId,
    name: r.user.name,
    email: r.user.email,
    phone: r.user.phone,
    profession: r.profession,
    bio: r.bio,
    location: r.location,
    avatarUrl: r.avatarUrl,
    isVerified: r.isVerified,
    verifiedAt: r.verifiedAt?.toISOString() ?? null,
    memberSince: r.user.createdAt.toISOString(),
    servicesCount: r._count.services,
    activeServicesCount: activeBy.get(r.id) ?? 0,
    completedJobs: r.completedJobs,
    rating: roundRating(r.reviewsCount > 0 ? r.rating : null),
    reviewsCount: r.reviewsCount,
  }));
}

function providerWhere(filter: AdminProviderFilter, query: string | undefined): Prisma.ProviderWhereInput {
  const byFilter: Prisma.ProviderWhereInput =
    filter === "unverified" ? { isVerified: false, ...OFFERING } : filter === "verified" ? { isVerified: true } : {};
  const text = query?.trim();
  return text
    ? {
        ...byFilter,
        user: {
          OR: [{ name: { contains: text, mode: "insensitive" } }, { email: { contains: text, mode: "insensitive" } }],
        },
      }
    : byFilter;
}

export class PrismaAdminQueryService implements AdminQueryService {
  async listCategories(): Promise<AdminCategoriesDto> {
    const [records, actions] = await Promise.all([
      prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: adminCategoryInclude }),
      history({ type: { in: [...CATEGORY_ACTIONS] } }),
    ]);
    return { categories: await toAdminCategories(records), history: actions };
  }

  async getCategory(id: string): Promise<AdminCategoryDto | null> {
    const record = await prisma.category.findUnique({ where: { id }, include: adminCategoryInclude });
    return record ? (await toAdminCategories([record]))[0] : null;
  }

  async getSummary(): Promise<AdminSummaryDto> {
    const [openReports, roomsWithOpenReports, unverifiedHosts, takenDownRooms, suspendedHosts, unverifiedProviders] = await Promise.all([
      prisma.listingReport.count({ where: { status: OPEN } }),
      prisma.roomListing.count({ where: { reports: { some: { status: OPEN } } } }),
      prisma.hostProfile.count({ where: { isVerified: false, suspendedAt: null } }),
      prisma.roomListing.count({ where: { suspendedAt: { not: null } } }),
      prisma.hostProfile.count({ where: { suspendedAt: { not: null } } }),
      prisma.provider.count({ where: { isVerified: false, ...OFFERING } }),
    ]);
    return { openReports, roomsWithOpenReports, unverifiedHosts, takenDownRooms, suspendedHosts, unverifiedProviders };
  }

  async listReportedRooms(
    filter: ReportQueueFilter,
    { page, limit }: { page: number; limit: number },
  ): Promise<Paginated<ReportedRoomDto>> {
    const reportWhere: Prisma.ListingReportWhereInput = filter === "open" ? { status: OPEN } : {};
    // Grouping the reports gives the ranking: most open reports first, then most recently reported.
    const [groups, total] = await Promise.all([
      prisma.listingReport.groupBy({
        by: ["listingId"],
        where: reportWhere,
        _count: { listingId: true },
        _max: { createdAt: true },
        orderBy:
          filter === "open"
            ? [{ _count: { listingId: "desc" } }, { _max: { createdAt: "desc" } }, { listingId: "asc" }]
            : [{ _max: { createdAt: "desc" } }, { listingId: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.roomListing.count({ where: { reports: { some: reportWhere } } }),
    ]);
    const ids = groups.map((g) => g.listingId);
    if (ids.length === 0) return paginate([], total, page, limit);

    const [rooms, openByReason, allReports] = await Promise.all([
      prisma.roomListing.findMany({
        where: { id: { in: ids } },
        select: {
          id: true,
          title: true,
          area: true,
          photos: true,
          isActive: true,
          suspendedAt: true,
          host: { select: { id: true, isVerified: true, suspendedAt: true, user: { select: { name: true } } } },
        },
      }),
      prisma.listingReport.groupBy({
        by: ["listingId", "reason"],
        where: { listingId: { in: ids }, status: OPEN },
        _count: { _all: true },
      }),
      prisma.listingReport.groupBy({
        by: ["listingId"],
        where: { listingId: { in: ids } },
        _count: { _all: true },
        _max: { createdAt: true },
      }),
    ]);
    const roomBy = new Map(rooms.map((r) => [r.id, r]));
    const allBy = new Map(allReports.map((g) => [g.listingId, g]));

    const items = ids.flatMap((id): ReportedRoomDto[] => {
      const room = roomBy.get(id);
      const all = allBy.get(id);
      if (!room || !all) return []; // deleted between the two reads
      const reasons: ReportedRoomDto["reasons"] = {};
      let openReports = 0;
      for (const g of openByReason.filter((x) => x.listingId === id)) {
        reasons[g.reason as ReportReason] = g._count._all;
        openReports += g._count._all;
      }
      return [
        {
          room: {
            id: room.id,
            title: room.title,
            area: room.area,
            photoUrl: room.photos[0] ?? null,
            isActive: room.isActive,
            takenDownAt: room.suspendedAt?.toISOString() ?? null,
          },
          host: {
            id: room.host.id,
            name: room.host.user.name,
            isVerified: room.host.isVerified,
            suspendedAt: room.host.suspendedAt?.toISOString() ?? null,
          },
          openReports,
          totalReports: all._count._all,
          reasons,
          lastReportedAt: all._max.createdAt!.toISOString(),
        },
      ];
    });
    return paginate(items, total, page, limit);
  }

  async getRoom(listingId: string): Promise<AdminRoomDto | null> {
    const record = await prisma.roomListing.findUnique({ where: { id: listingId }, include: hostListingInclude });
    if (!record) return null;
    const [ratings, hostRecord, reports, actions] = await Promise.all([
      ratingsFor([record]),
      prisma.hostProfile.findUniqueOrThrow({ where: { id: record.hostId }, include: adminHostInclude }),
      prisma.listingReport.findMany({
        where: { listingId },
        include: {
          reporter: { select: { id: true, name: true, email: true } },
          reviewedBy: { select: { name: true } },
        },
        // Open reports first (enum order), newest first within each status.
        orderBy: [{ status: "asc" }, { createdAt: "desc" }, { id: "asc" }],
      }),
      history({ OR: [{ listingId }, { hostId: record.hostId }] }),
    ]);
    const [host] = await toAdminHosts([hostRecord]);
    return {
      room: { ...toHostListingDto(record, ratings), takenDownAt: record.suspendedAt?.toISOString() ?? null },
      host,
      reports: reports.map(
        (r): AdminReportDto => ({
          id: r.id,
          reason: r.reason as ReportReason,
          details: r.details,
          status: r.status as ReportStatus,
          reporter: r.reporter,
          createdAt: r.createdAt.toISOString(),
          reviewedAt: r.reviewedAt?.toISOString() ?? null,
          reviewedBy: r.reviewedBy?.name ?? null,
        }),
      ),
      history: actions,
    };
  }

  async listHosts(
    filter: AdminHostFilter,
    query: string | undefined,
    { page, limit }: { page: number; limit: number },
  ): Promise<Paginated<AdminHostDto>> {
    const where = hostWhere(filter, query);
    // Hosts waiting longest for verification come first; otherwise newest first.
    const direction = filter === "unverified" ? "asc" : "desc";
    const [records, total] = await Promise.all([
      prisma.hostProfile.findMany({
        where,
        include: adminHostInclude,
        orderBy: [{ createdAt: direction }, { id: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.hostProfile.count({ where }),
    ]);
    return paginate(await toAdminHosts(records), total, page, limit);
  }

  async getHost(hostId: string): Promise<AdminHostDetailDto | null> {
    const record = await prisma.hostProfile.findUnique({ where: { id: hostId }, include: adminHostInclude });
    if (!record) return null;
    const rooms = await prisma.roomListing.findMany({
      where: { hostId },
      select: {
        id: true,
        title: true,
        area: true,
        isActive: true,
        suspendedAt: true,
        _count: { select: { reports: { where: { status: OPEN } } } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    });
    const [[host], actions] = await Promise.all([
      toAdminHosts([record]),
      history({ OR: [{ hostId }, { listingId: { in: rooms.map((r) => r.id) } }] }),
    ]);
    return {
      host,
      rooms: rooms.map((r) => ({
        id: r.id,
        title: r.title,
        area: r.area,
        isActive: r.isActive,
        takenDownAt: r.suspendedAt?.toISOString() ?? null,
        openReports: r._count.reports,
      })),
      history: actions,
    };
  }

  async listProviders(
    filter: AdminProviderFilter,
    query: string | undefined,
    { page, limit }: { page: number; limit: number },
  ): Promise<Paginated<AdminProviderDto>> {
    const where = providerWhere(filter, query);
    // Pros waiting longest for verification come first; otherwise newest first.
    const direction = filter === "unverified" ? "asc" : "desc";
    const [records, total] = await Promise.all([
      prisma.provider.findMany({
        where,
        include: adminProviderInclude,
        orderBy: [{ createdAt: direction }, { id: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.provider.count({ where }),
    ]);
    return paginate(await toAdminProviders(records), total, page, limit);
  }

  async getProvider(providerId: string): Promise<AdminProviderDetailDto | null> {
    const record = await prisma.provider.findUnique({ where: { id: providerId }, include: adminProviderInclude });
    if (!record) return null;
    const [[provider], services, actions] = await Promise.all([
      toAdminProviders([record]),
      prisma.service.findMany({
        where: { providerId },
        select: { id: true, name: true, price: true, isActive: true, category: { select: { name: true } } },
        orderBy: [{ isActive: "desc" }, { createdAt: "desc" }, { id: "asc" }],
      }),
      history({ providerId }),
    ]);
    return {
      provider,
      services: services.map((s) => ({
        id: s.id,
        name: s.name,
        category: s.category.name,
        price: Number(s.price),
        isActive: s.isActive,
      })),
      history: actions,
    };
  }
}
