import { prisma, type Booking as PrismaBooking } from "@servo/database";
import type { BookingRepository } from "../../application/ports/booking-repository.port.js";
import { Booking } from "../../domain/entities/booking.entity.js";
import { BookingStatus } from "../../domain/enums/booking-status.enum.js";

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
      },
    });
    return toDomain(record);
  }

  saveStatusChange(booking: Booking, expectedStatus: BookingStatus): Promise<boolean> {
    return prisma.$transaction(async (tx) => {
      // Conditional update: only applies if nobody changed the status in the meantime.
      const { count } = await tx.booking.updateMany({
        where: { id: booking.id, status: expectedStatus },
        data: { status: booking.status },
      });
      if (count === 0) return false;

      if (booking.status === BookingStatus.COMPLETED && expectedStatus !== BookingStatus.COMPLETED) {
        await tx.provider.update({
          where: { id: booking.providerId },
          data: { completedJobs: { increment: 1 } },
        });
      }
      return true;
    });
  }
}
