import { prisma, type Prisma } from "@servo/database";
import type { Paginated } from "@servo/contracts";
import type {
  BookingFilters,
  BookingQueryService,
  BookingView,
} from "../../application/ports/booking-query.port.js";
import { BookingStatus } from "../../domain/enums/booking-status.enum.js";
import { LATE_CANCELLATION_DAYS, freeCancellationUntil } from "../../domain/bookings/cancellation-rules.js";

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
  // The open request for a new time and the moves agreed, oldest first.
  timeChanges: {
    where: { status: { in: ["PROPOSED", "ACCEPTED"] } },
    orderBy: { createdAt: "asc" },
    select: { id: true, fromAt: true, toAt: true, proposedBy: true, status: true, createdAt: true, decidedAt: true },
  },
} satisfies Prisma.BookingInclude;

const side = (value: "CUSTOMER" | "PROVIDER") => (value === "CUSTOMER" ? "customer" : "provider");

const lateCancellationsSince = () => new Date(Date.now() - LATE_CANCELLATION_DAYS * 86_400_000);

/** Accepted jobs each customer cancelled late in the counted period; customers with none are left out. */
async function lateCancellationsByCustomer(customerIds: string[]): Promise<Map<string, number>> {
  if (customerIds.length === 0) return new Map();
  const rows = await prisma.booking.groupBy({
    by: ["customerId"],
    where: {
      customerId: { in: [...new Set(customerIds)] },
      cancelledLate: true,
      cancelledBy: "CUSTOMER",
      cancelledAt: { gte: lateCancellationsSince() },
    },
    _count: { _all: true },
  });
  return new Map(rows.map((row) => [row.customerId, row._count._all]));
}

/** Accepted jobs the provider cancelled late in the counted period. */
export function countProviderLateCancellations(providerId: string): Promise<number> {
  return prisma.booking.count({
    where: { providerId, cancelledLate: true, cancelledBy: "PROVIDER", cancelledAt: { gte: lateCancellationsSince() } },
  });
}

type BookingRecord = Prisma.BookingGetPayload<{ include: typeof bookingInclude }>;

function toView(record: BookingRecord, customerLateCancellations = 0): BookingView {
  const open = record.timeChanges.filter((change) => change.status === "PROPOSED").at(-1);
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
    timeChange: open
      ? {
          id: open.id,
          fromAt: open.fromAt.toISOString(),
          toAt: open.toAt.toISOString(),
          proposedBy: side(open.proposedBy),
          createdAt: open.createdAt.toISOString(),
        }
      : null,
    moves: record.timeChanges
      .filter((change) => change.status === "ACCEPTED")
      .map((change) => ({
        from: change.fromAt.toISOString(),
        to: change.toAt.toISOString(),
        by: side(change.proposedBy),
        at: (change.decidedAt ?? change.createdAt).toISOString(),
      })),
    cancelPolicy:
      record.cancelWindowHours === null
        ? null
        : {
            windowHours: record.cancelWindowHours,
            freeUntil: freeCancellationUntil(record.scheduledAt, record.cancelWindowHours)!.toISOString(),
          },
    cancellation:
      record.cancelledAt && record.cancelledBy
        ? {
            at: record.cancelledAt.toISOString(),
            by: side(record.cancelledBy),
            reason: record.cancelReason,
            late: record.cancelledLate,
          }
        : null,
    customerLateCancellations,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export class PrismaBookingQueryService implements BookingQueryService {
  async getById(id: string): Promise<BookingView | null> {
    const record = await prisma.booking.findUnique({ where: { id }, include: bookingInclude });
    if (!record) return null;
    const late = await lateCancellationsByCustomer([record.customerId]);
    return toView(record, late.get(record.customerId));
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

    const late = await lateCancellationsByCustomer(records.map((record) => record.customerId));
    return {
      items: records.map((record) => toView(record, late.get(record.customerId))),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }
}
