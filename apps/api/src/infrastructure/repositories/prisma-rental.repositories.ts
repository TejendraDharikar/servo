import { prisma, Prisma, type RoomListing as PrismaRoomListing, type RentalRequest as PrismaRental } from "@servo/database";
import type {
  HostProfileRecord,
  HostRepository,
  ListingRepository,
  RentalCreateResult,
  RentalRepository,
  RentalSaveResult,
  StayReviewRepository,
  ListingReportRepository,
} from "../../application/ports/rental-repositories.port.js";
import type { ListingReport } from "../../domain/entities/listing-report.entity.js";
import type { StayReview } from "../../domain/entities/stay-review.entity.js";
import { RoomListing } from "../../domain/entities/room-listing.entity.js";
import { RentalRequest, type RequestableListing } from "../../domain/entities/rental-request.entity.js";
import {
  ROOM_HELD_STATUSES,
  RentalStatus,
  type RoomType,
  type StayType,
} from "../../domain/enums/rental.enum.js";

const hostSelect = { id: true, userId: true, about: true, isVerified: true, suspendedAt: true } satisfies Prisma.HostProfileSelect;

export class PrismaHostRepository implements HostRepository {
  findByUserId(userId: string): Promise<HostProfileRecord | null> {
    return prisma.hostProfile.findUnique({ where: { userId }, select: hostSelect });
  }

  upsert(userId: string, { about, phone }: { about: string; phone: string }): Promise<HostProfileRecord> {
    return prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { phone } });
      return tx.hostProfile.upsert({
        where: { userId },
        create: { userId, about },
        update: { about },
        select: hostSelect,
      });
    });
  }
}

function toListing(record: PrismaRoomListing): RoomListing {
  return new RoomListing({
    id: record.id,
    hostId: record.hostId,
    title: record.title,
    description: record.description,
    area: record.area,
    address: record.address,
    roomType: record.roomType as RoomType,
    stayType: record.stayType as StayType,
    price: Number(record.price),
    deposit: record.deposit === null ? null : Number(record.deposit),
    availableFrom: record.availableFrom,
    minStay: record.minStay,
    furnished: record.furnished,
    houseRules: record.houseRules,
    photoUrl: record.photoUrl,
    isActive: record.isActive,
  });
}

function listingData(listing: RoomListing) {
  const { id: _id, hostId: _hostId, ...data } = listing.toJSON();
  return data;
}

export class PrismaListingRepository implements ListingRepository {
  async findById(id: string): Promise<RoomListing | null> {
    const record = await prisma.roomListing.findUnique({ where: { id } });
    return record ? toListing(record) : null;
  }

  async findRequestable(id: string): Promise<RequestableListing | null> {
    const record = await prisma.roomListing.findUnique({
      where: { id },
      include: { host: { select: { userId: true, suspendedAt: true } } },
    });
    if (!record) return null;
    return {
      id: record.id,
      hostId: record.hostId,
      hostUserId: record.host.userId,
      stayType: record.stayType as StayType,
      price: Number(record.price),
      minStay: record.minStay,
      availableFrom: record.availableFrom,
      deposit: record.deposit === null ? null : Number(record.deposit),
      houseRules: record.houseRules,
      isActive: record.isActive,
      takenDown: record.suspendedAt !== null || record.host.suspendedAt !== null,
    };
  }

  async create(listing: RoomListing): Promise<void> {
    await prisma.roomListing.create({ data: { id: listing.id, hostId: listing.hostId, ...listingData(listing) } });
  }

  async save(listing: RoomListing): Promise<void> {
    await prisma.roomListing.update({ where: { id: listing.id }, data: listingData(listing) });
  }

  async hasRentals(id: string): Promise<boolean> {
    return (await prisma.rentalRequest.count({ where: { listingId: id } })) > 0;
  }

  async delete(id: string): Promise<void> {
    await prisma.roomListing.delete({ where: { id } });
  }
}

function toRental(record: PrismaRental): RentalRequest {
  return new RentalRequest({
    id: record.id,
    listingId: record.listingId,
    renterId: record.renterId,
    hostId: record.hostId,
    startDate: record.startDate,
    endDate: record.endDate,
    stayType: record.stayType as StayType,
    price: Number(record.price),
    total: Number(record.total),
    deposit: record.deposit === null ? null : Number(record.deposit),
    houseRules: record.houseRules,
    message: record.message,
    status: record.status as RentalStatus,
    endedAt: record.endedAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  });
}

/**
 * Locks the listing row, then looks for a held stay (accepted or active) sharing a night with
 * these dates. Holding the lock until the transaction ends serialises requests and accepts
 * for one room, so two overlapping stays can never both be held.
 */
async function datesTaken(
  tx: Prisma.TransactionClient,
  rental: RentalRequest,
): Promise<boolean> {
  await tx.$queryRaw`SELECT id FROM "RoomListing" WHERE id = ${rental.listingId} FOR UPDATE`;
  const clash = await tx.rentalRequest.findFirst({
    where: {
      listingId: rental.listingId,
      id: { not: rental.id },
      status: { in: [...ROOM_HELD_STATUSES] },
      startDate: { lt: rental.endDate },
      endDate: { gt: rental.startDate },
    },
    select: { id: true },
  });
  return clash !== null;
}

export class PrismaRentalRepository implements RentalRepository {
  async findById(id: string): Promise<RentalRequest | null> {
    const record = await prisma.rentalRequest.findUnique({ where: { id } });
    return record ? toRental(record) : null;
  }

  create(rental: RentalRequest): Promise<RentalCreateResult> {
    return prisma.$transaction(async (tx) => {
      if (await datesTaken(tx, rental)) return "unavailable";
      const { endedAt: _endedAt, createdAt: _createdAt, updatedAt: _updatedAt, ...data } = rental.toJSON();
      await tx.rentalRequest.create({ data });
      return "saved";
    });
  }

  saveStatusChange(rental: RentalRequest, expectedStatus: RentalStatus): Promise<RentalSaveResult> {
    return prisma.$transaction(async (tx) => {
      if (rental.status === RentalStatus.ACCEPTED && (await datesTaken(tx, rental))) return "unavailable";
      // Conditional update: only applies if nobody changed the status in the meantime.
      const { count } = await tx.rentalRequest.updateMany({
        where: { id: rental.id, status: expectedStatus },
        data: { status: rental.status, endedAt: rental.endedAt },
      });
      return count === 0 ? "stale" : "saved";
    });
  }
}

export class PrismaStayReviewRepository implements StayReviewRepository {
  async create(review: StayReview): Promise<boolean> {
    const data = review.toJSON();
    try {
      await prisma.$transaction(async (tx) => {
        // Lock the stay so two reviews saved at once both see each other and both get published.
        await tx.$queryRaw`SELECT id FROM "RentalRequest" WHERE id = ${data.rentalId} FOR UPDATE`;
        const other = await tx.stayReview.findUnique({
          where: { rentalId_author: { rentalId: data.rentalId, author: data.author === "HOST" ? "RENTER" : "HOST" } },
          select: { id: true, publishedAt: true },
        });
        const now = new Date();
        // Both sides have now reviewed: publish both straight away.
        if (other && other.publishedAt > now) {
          await tx.stayReview.update({ where: { id: other.id }, data: { publishedAt: now } });
        }
        await tx.stayReview.create({ data: { ...data, publishedAt: other ? now : data.publishedAt } });
      });
      return true;
    } catch (error) {
      // (rentalId, author) is unique: this side already reviewed (e.g. a double submit).
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return false;
      throw error;
    }
  }
}

export class PrismaListingReportRepository implements ListingReportRepository {
  async create(report: ListingReport): Promise<{ created: boolean; openReports: number }> {
    const { id, listingId, reporterId, reason, details } = report.toJSON();
    let created = true;
    try {
      await prisma.listingReport.create({ data: { id, listingId, reporterId, reason, details } });
    } catch (error) {
      // (listingId, reporterId) is unique: this person already reported the room.
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
      created = false;
    }
    const openReports = await prisma.listingReport.count({ where: { listingId, status: "OPEN" } });
    return { created, openReports };
  }

  async hasReported(listingId: string, reporterId: string): Promise<boolean> {
    const found = await prisma.listingReport.findUnique({
      where: { listingId_reporterId: { listingId, reporterId } },
      select: { id: true },
    });
    return found !== null;
  }
}
