import { prisma, type Booking as PrismaBooking, type BookingTimeChange as PrismaTimeChange, type Prisma } from "@servo/database";
import type {
  BookingRepository,
  BookingSaveResult,
  BookingSnapshot,
  ReplacedTimeChange,
} from "../../application/ports/booking-repository.port.js";
import { Booking, type BookingActor } from "../../domain/entities/booking.entity.js";
import { BookingTimeChange, type TimeChangeStatus } from "../../domain/entities/booking-time-change.entity.js";
import { BookingStatus } from "../../domain/enums/booking-status.enum.js";
import { findBusyPeriods } from "./prisma-availability.repository.js";
import type { NewBookingSeries } from "../../application/ports/booking-series-repository.port.js";

function toDomain(record: PrismaBooking): Booking {
  return new Booking({
    id: record.id,
    customerId: record.customerId,
    providerId: record.providerId,
    serviceId: record.serviceId,
    scheduledAt: record.scheduledAt,
    address: record.address,
    details: record.details,
    status: record.status as BookingStatus,
    price: Number(record.price),
    durationMinutes: record.durationMinutes,
    cancelWindowHours: record.cancelWindowHours,
    cancellation:
      record.cancelledAt && record.cancelledBy
        ? {
            at: record.cancelledAt,
            by: record.cancelledBy.toLowerCase() as BookingActor,
            reason: record.cancelReason,
            late: record.cancelledLate,
          }
        : null,
    noShow:
      record.noShowReportedAt && record.noShowReportedBy
        ? {
            reportedAt: record.noShowReportedAt,
            reportedBy: record.noShowReportedBy.toLowerCase() as BookingActor,
            note: record.noShowNote,
            disputedAt: record.noShowDisputedAt,
            disputeNote: record.noShowDisputeNote,
          }
        : null,
    seriesId: record.seriesId,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  });
}

const SIDE_TO_DB = { customer: "CUSTOMER", provider: "PROVIDER" } as const;

function timeChangeToDomain(record: PrismaTimeChange): BookingTimeChange {
  return new BookingTimeChange({
    id: record.id,
    bookingId: record.bookingId,
    fromAt: record.fromAt,
    toAt: record.toAt,
    proposedBy: record.proposedBy.toLowerCase() as BookingActor,
    status: record.status as TimeChangeStatus,
    createdAt: record.createdAt,
    decidedAt: record.decidedAt,
  });
}

/**
 * Locks the booking row until the transaction ends, so nothing else changes its time, status or
 * requests for a new time meanwhile. False if it no longer looks like `expected`.
 */
async function lockBooking(tx: Prisma.TransactionClient, id: string, expected: BookingSnapshot): Promise<boolean> {
  const rows = await tx.$queryRaw<{ status: string; scheduledAt: Date }[]>`
    SELECT status::text AS status, "scheduledAt" FROM "Booking" WHERE id = ${id} FOR UPDATE`;
  const row = rows[0];
  return Boolean(row && row.status === expected.status && row.scheduledAt.getTime() === expected.scheduledAt.getTime());
}

/**
 * Inserts a request for a new time (or the record of a move), closing `replaces` first. False
 * if the booking has another open request: only one may be open at a time.
 */
async function insertTimeChange(
  tx: Prisma.TransactionClient,
  change: BookingTimeChange,
  replaces: ReplacedTimeChange | null,
): Promise<boolean> {
  const open = await tx.bookingTimeChange.findMany({
    where: { bookingId: change.bookingId, status: "PROPOSED" },
    select: { id: true },
  });
  if (open.some((row) => row.id !== replaces?.id)) return false;
  if (replaces) {
    const { count } = await tx.bookingTimeChange.updateMany({
      where: { id: replaces.id, status: "PROPOSED" },
      data: { status: replaces.status, decidedAt: change.createdAt },
    });
    if (count === 0) return false;
  }
  await tx.bookingTimeChange.create({
    data: {
      id: change.id,
      bookingId: change.bookingId,
      fromAt: change.fromAt,
      toAt: change.toAt,
      proposedBy: SIDE_TO_DB[change.proposedBy],
      status: change.status,
      createdAt: change.createdAt,
      decidedAt: change.decidedAt,
    },
  });
  return true;
}

export class PrismaBookingRepository implements BookingRepository {
  async findById(id: string): Promise<Booking | null> {
    const record = await prisma.booking.findUnique({ where: { id } });
    return record ? toDomain(record) : null;
  }

  async create(booking: Booking, series?: NewBookingSeries): Promise<Booking> {
    const data = {
      id: booking.id,
      customerId: booking.customerId,
      providerId: booking.providerId,
      serviceId: booking.serviceId,
      scheduledAt: booking.scheduledAt,
      address: booking.address,
      details: booking.details ?? null,
      status: booking.status,
      price: booking.price,
      durationMinutes: booking.durationMinutes,
      cancelWindowHours: booking.cancelWindowHours,
      seriesId: booking.seriesId,
    };
    // A new repeat is saved with its first job, or not at all.
    const record = series
      ? await prisma.$transaction(async (tx) => {
          await tx.bookingSeries.create({ data: series });
          return tx.booking.create({ data });
        })
      : await prisma.booking.create({ data });
    return toDomain(record);
  }

  saveStatusChange(booking: Booking, expectedStatus: BookingStatus): Promise<BookingSaveResult> {
    return prisma.$transaction(async (tx) => {
      if (booking.status === BookingStatus.ACCEPTED && expectedStatus !== BookingStatus.ACCEPTED) {
        // One accept per provider at a time: lock the provider row, then check that no other
        // held job overlaps. A second accept waits here and then sees the first one's job.
        await tx.$queryRaw`SELECT id FROM "Provider" WHERE id = ${booking.providerId} FOR UPDATE`;
        const clashes = await findBusyPeriods(tx, booking.providerId, booking.scheduledAt, booking.endsAt, booking.id);
        if (clashes.length > 0) return "unavailable";
      }

      // Conditional update: only applies if nobody changed the status in the meantime.
      const cancellation = booking.status === BookingStatus.CANCELLED ? booking.cancellation : null;
      const noShow = booking.status === BookingStatus.NO_SHOW ? booking.noShow : null;
      const { count } = await tx.booking.updateMany({
        // A no-show is judged against the job's time, so that mustn't have moved meanwhile either.
        where: { id: booking.id, status: expectedStatus, ...(noShow && { scheduledAt: booking.scheduledAt }) },
        data: {
          status: booking.status,
          ...(cancellation && {
            cancelledAt: cancellation.at,
            cancelledBy: SIDE_TO_DB[cancellation.by],
            cancelReason: cancellation.reason,
            cancelledLate: cancellation.late,
          }),
          ...(noShow && {
            noShowReportedAt: noShow.reportedAt,
            noShowReportedBy: SIDE_TO_DB[noShow.reportedBy],
            noShowNote: noShow.note,
          }),
        },
      });
      if (count === 0) return "stale";

      if (booking.status === BookingStatus.COMPLETED && expectedStatus !== BookingStatus.COMPLETED) {
        await tx.provider.update({
          where: { id: booking.providerId },
          data: { completedJobs: { increment: 1 } },
        });
      }
      // A new time asked for before this change no longer applies as it was meant.
      await tx.bookingTimeChange.updateMany({
        where: { bookingId: booking.id, status: "PROPOSED" },
        data: { status: "EXPIRED", decidedAt: new Date() },
      });
      return "saved";
    });
  }

  async saveNoShowDispute(booking: Booking): Promise<boolean> {
    const dispute = booking.noShow;
    if (!dispute?.disputedAt) return false;
    // Raw SQL so "updatedAt" doesn't move: a dispute isn't a change to the booking itself.
    const updated = await prisma.$executeRaw`
      UPDATE "Booking" SET "noShowDisputedAt" = ${dispute.disputedAt}, "noShowDisputeNote" = ${dispute.disputeNote}
      WHERE "id" = ${booking.id} AND "status" = 'NO_SHOW' AND "noShowDisputedAt" IS NULL`;
    return updated === 1;
  }

  async findOpenTimeChange(bookingId: string): Promise<BookingTimeChange | null> {
    const record = await prisma.bookingTimeChange.findFirst({
      where: { bookingId, status: "PROPOSED" },
      orderBy: { createdAt: "desc" },
    });
    return record ? timeChangeToDomain(record) : null;
  }

  addTimeChange(
    change: BookingTimeChange,
    expected: BookingSnapshot,
    replaces: ReplacedTimeChange | null,
  ): Promise<"saved" | "stale"> {
    return prisma.$transaction(async (tx) => {
      if (!(await lockBooking(tx, change.bookingId, expected))) return "stale";
      return (await insertTimeChange(tx, change, replaces)) ? "saved" : "stale";
    });
  }

  moveBooking(
    booking: Booking,
    expected: BookingSnapshot,
    change: BookingTimeChange,
    replaces: ReplacedTimeChange | null,
  ): Promise<BookingSaveResult> {
    return prisma.$transaction(async (tx) => {
      const holdsTime = booking.status === BookingStatus.ACCEPTED;
      // Provider before booking, the order accepting a booking locks them in, so the two can't deadlock.
      if (holdsTime) await tx.$queryRaw`SELECT id FROM "Provider" WHERE id = ${booking.providerId} FOR UPDATE`;
      if (!(await lockBooking(tx, booking.id, expected))) return "stale";
      if (holdsTime) {
        const clashes = await findBusyPeriods(tx, booking.providerId, booking.scheduledAt, booking.endsAt, booking.id);
        if (clashes.length > 0) return "unavailable";
      }

      const existing = await tx.bookingTimeChange.findUnique({ where: { id: change.id }, select: { status: true } });
      if (existing) {
        if (existing.status !== "PROPOSED") return "stale";
        await tx.bookingTimeChange.update({
          where: { id: change.id },
          data: { status: "ACCEPTED", decidedAt: change.decidedAt },
        });
      } else if (!(await insertTimeChange(tx, change, replaces))) {
        return "stale";
      }

      await tx.booking.update({
        where: { id: booking.id },
        data: { scheduledAt: booking.scheduledAt, status: booking.status, reminderSentAt: null },
      });
      return "saved";
    });
  }

  async closeTimeChange(change: BookingTimeChange): Promise<boolean> {
    const { count } = await prisma.bookingTimeChange.updateMany({
      where: { id: change.id, status: "PROPOSED" },
      data: { status: change.status, decidedAt: change.decidedAt },
    });
    return count === 1;
  }
}
