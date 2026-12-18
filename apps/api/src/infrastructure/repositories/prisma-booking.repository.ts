import { prisma, type Booking as PrismaBooking } from "@servo/database";
import type { BookingRepository, BookingSaveResult } from "../../application/ports/booking-repository.port.js";
import { Booking } from "../../domain/entities/booking.entity.js";
import { BookingStatus } from "../../domain/enums/booking-status.enum.js";
import { findBusyPeriods } from "./prisma-availability.repository.js";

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
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  });
}

export class PrismaBookingRepository implements BookingRepository {
  async findById(id: string): Promise<Booking | null> {
    const record = await prisma.booking.findUnique({ where: { id } });
    return record ? toDomain(record) : null;
  }

  async create(booking: Booking): Promise<Booking> {
    const record = await prisma.booking.create({
      data: {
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
      },
    });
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
      const { count } = await tx.booking.updateMany({
        where: { id: booking.id, status: expectedStatus },
        data: { status: booking.status },
      });
      if (count === 0) return "stale";

      if (booking.status === BookingStatus.COMPLETED && expectedStatus !== BookingStatus.COMPLETED) {
        await tx.provider.update({
          where: { id: booking.providerId },
          data: { completedJobs: { increment: 1 } },
        });
      }
      return "saved";
    });
  }
}
