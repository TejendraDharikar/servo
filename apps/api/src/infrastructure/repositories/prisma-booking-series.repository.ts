import { prisma } from "@servo/database";
import type { RepeatEndReason } from "@servo/contracts";
import type { BookingSeries, BookingSeriesRepository } from "../../application/ports/booking-series-repository.port.js";
import type { RepeatEveryWeeks } from "../../domain/bookings/repeat-rules.js";

type StoredReason = "CUSTOMER" | "PROVIDER" | "DECLINED" | "NO_SHOW" | "UNAVAILABLE" | "SERVICE_GONE" | "ACCOUNT_DELETED";

/** "service-gone" <-> "SERVICE_GONE" */
export const toStoredReason = (reason: RepeatEndReason) => reason.toUpperCase().replace("-", "_") as StoredReason;
export const fromStoredReason = (reason: StoredReason) => reason.toLowerCase().replace("_", "-") as RepeatEndReason;

export class PrismaBookingSeriesRepository implements BookingSeriesRepository {
  async findById(id: string): Promise<BookingSeries | null> {
    const row = await prisma.bookingSeries.findUnique({ where: { id } });
    if (!row) return null;
    return {
      id: row.id,
      customerId: row.customerId,
      providerId: row.providerId,
      serviceId: row.serviceId,
      everyWeeks: row.everyWeeks as RepeatEveryWeeks,
      anchorAt: row.anchorAt,
      address: row.address,
      details: row.details,
      endedAt: row.endedAt,
      endReason: row.endReason ? fromStoredReason(row.endReason) : null,
    };
  }

  async end(id: string, reason: RepeatEndReason, at: Date): Promise<boolean> {
    const { count } = await prisma.bookingSeries.updateMany({
      where: { id, endedAt: null },
      data: { endedAt: at, endReason: toStoredReason(reason) },
    });
    return count === 1;
  }
}
