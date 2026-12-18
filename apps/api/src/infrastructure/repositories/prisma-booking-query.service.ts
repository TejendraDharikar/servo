import { prisma, type Prisma } from "@servo/database";
import type { Paginated } from "@servo/contracts";
import type {
  BookingFilters,
  BookingQueryService,
  BookingView,
} from "../../application/ports/booking-query.port.js";
import { BookingStatus } from "../../domain/enums/booking-status.enum.js";

const OPEN_STATUSES = [BookingStatus.PENDING, BookingStatus.ACCEPTED, BookingStatus.IN_PROGRESS];
const CLOSED_STATUSES = [BookingStatus.COMPLETED, BookingStatus.REJECTED, BookingStatus.CANCELLED];

const bookingInclude = {
  service: {
    select: {
      id: true,
      name: true,
      imageUrl: true,
      category: { select: { id: true, name: true, slug: true } },
    },
  },
  provider: {
    select: { id: true, avatarUrl: true, location: true, user: { select: { name: true } } },
  },
  customer: { select: { id: true, name: true, phone: true } },
  review: {
    select: { id: true, rating: true, comment: true, createdAt: true, editedAt: true, reply: true, repliedAt: true },
  },
} satisfies Prisma.BookingInclude;

type BookingRecord = Prisma.BookingGetPayload<{ include: typeof bookingInclude }>;

function toView(record: BookingRecord): BookingView {
  return {
    id: record.id,
    status: record.status as BookingStatus,
    scheduledAt: record.scheduledAt.toISOString(),
    address: record.address,
    details: record.details,
    price: Number(record.price),
    durationMinutes: record.durationMinutes,
    service: record.service,
    provider: {
      id: record.provider.id,
      name: record.provider.user.name,
      avatarUrl: record.provider.avatarUrl,
      location: record.provider.location,
    },
    customer: record.customer,
    review: record.review
      ? {
          ...record.review,
          createdAt: record.review.createdAt.toISOString(),
          editedAt: record.review.editedAt?.toISOString() ?? null,
          repliedAt: record.review.repliedAt?.toISOString() ?? null,
        }
      : null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export class PrismaBookingQueryService implements BookingQueryService {
  async getById(id: string): Promise<BookingView | null> {
    const record = await prisma.booking.findUnique({ where: { id }, include: bookingInclude });
    return record ? toView(record) : null;
  }

  listForCustomer(customerId: string, filters: BookingFilters): Promise<Paginated<BookingView>> {
    return this.list({ customerId }, filters);
  }

  listForProvider(providerId: string, filters: BookingFilters): Promise<Paginated<BookingView>> {
    return this.list({ providerId }, filters);
  }

  /**
   * "upcoming" = still open (pending, accepted, in progress), soonest first.
   * "past" = finished (completed, rejected, cancelled), most recent first.
   */
  private async list(
    owner: Prisma.BookingWhereInput,
    { status, scope, page, limit }: BookingFilters,
  ): Promise<Paginated<BookingView>> {
    const scopeStatuses = scope === "upcoming" ? OPEN_STATUSES : scope === "past" ? CLOSED_STATUSES : undefined;
    const where: Prisma.BookingWhereInput = {
      ...owner,
      ...(status ? { status } : scopeStatuses ? { status: { in: scopeStatuses } } : {}),
    };
    const direction = scope === "upcoming" ? "asc" : "desc";

    const [records, total] = await prisma.$transaction([
      prisma.booking.findMany({
        where,
        include: bookingInclude,
        orderBy: [{ scheduledAt: direction }, { id: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.booking.count({ where }),
    ]);

    return {
      items: records.map(toView),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }
}
