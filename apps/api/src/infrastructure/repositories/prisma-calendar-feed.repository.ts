import { prisma } from "@servo/database";
import type { CalendarFeedRepository } from "../../application/ports/calendar-feed.port.js";
import type { CalendarBooking, CalendarStay } from "../../application/calendar/calendar-events.js";
import { parseCalendarDate, toCalendarString } from "../../domain/values/calendar-date.js";

// Done ones too: a job shouldn't vanish from someone's calendar once it's marked completed.
const HELD_BOOKINGS = ["ACCEPTED", "IN_PROGRESS", "COMPLETED"] as const;
const HELD_STAYS = ["ACCEPTED", "ACTIVE", "ENDED"] as const;

export class PrismaCalendarFeedRepository implements CalendarFeedRepository {
  async getFeed(userId: string): Promise<{ on: boolean; version: number } | null> {
    const user = await prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { calendarFeedOn: true, calendarFeedVersion: true },
    });
    return user && { on: user.calendarFeedOn, version: user.calendarFeedVersion };
  }

  async setFeed(userId: string, feed: { on: boolean; version: number }): Promise<void> {
    await prisma.user.update({ where: { id: userId }, data: { calendarFeedOn: feed.on, calendarFeedVersion: feed.version } });
  }

  async bookings(userId: string, since: Date, limit: number): Promise<CalendarBooking[]> {
    const records = await prisma.booking.findMany({
      where: {
        status: { in: [...HELD_BOOKINGS] },
        scheduledAt: { gte: since },
        OR: [{ customerId: userId }, { provider: { userId } }],
      },
      orderBy: { scheduledAt: "asc" },
      take: limit,
      select: {
        id: true,
        scheduledAt: true,
        durationMinutes: true,
        address: true,
        customerId: true,
        service: { select: { name: true } },
        customer: { select: { name: true } },
        provider: { select: { user: { select: { name: true } } } },
      },
    });
    return records.map((b) => ({
      id: b.id,
      service: b.service.name,
      scheduledAt: b.scheduledAt,
      durationMinutes: b.durationMinutes,
      address: b.address,
      providerName: b.provider.user.name,
      customerName: b.customer.name,
      as: b.customerId === userId ? "customer" : "provider",
    }));
  }

  async stays(userId: string, since: string, limit: number): Promise<CalendarStay[]> {
    const records = await prisma.rentalRequest.findMany({
      where: {
        status: { in: [...HELD_STAYS] },
        endDate: { gte: parseCalendarDate(since)! },
        OR: [{ renterId: userId }, { host: { userId } }],
      },
      orderBy: { startDate: "asc" },
      take: limit,
      select: {
        id: true,
        startDate: true,
        endDate: true,
        renterId: true,
        renter: { select: { name: true } },
        host: { select: { user: { select: { name: true } } } },
        listing: { select: { title: true, address: true } },
      },
    });
    return records.map((r) => ({
      id: r.id,
      room: r.listing.title,
      startDate: toCalendarString(r.startDate),
      endDate: toCalendarString(r.endDate),
      address: r.listing.address,
      hostName: r.host.user.name,
      renterName: r.renter.name,
      as: r.renterId === userId ? "renter" : "host",
    }));
  }
}
