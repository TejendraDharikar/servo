import { prisma, Prisma } from "@servo/database";
import type {
  AvailabilityRepository,
  ScheduleQuery,
  StoredSchedule,
} from "../../application/ports/availability.port.js";
import type { BusyPeriod, DayHours, TimeOffPeriod } from "../../domain/scheduling/availability.js";

/** Bookings in these states hold the provider's time. */
export const TIME_HOLDING_STATUSES = ["ACCEPTED", "IN_PROGRESS"] as const;

/** Held jobs of a provider overlapping [from, to), optionally ignoring one booking. */
export async function findBusyPeriods(
  db: Prisma.TransactionClient | typeof prisma,
  providerId: string,
  from: Date,
  to: Date,
  exceptBookingId?: string,
): Promise<BusyPeriod[]> {
  const rows = await db.$queryRaw<{ start: Date; end: Date }[]>`
    SELECT "scheduledAt" AS start,
           "scheduledAt" + make_interval(mins => "durationMinutes") AS "end"
    FROM "Booking"
    WHERE "providerId" = ${providerId}
      AND status::text IN (${Prisma.join([...TIME_HOLDING_STATUSES])})
      AND "scheduledAt" < ${to}
      AND "scheduledAt" + make_interval(mins => "durationMinutes") > ${from}
      ${exceptBookingId ? Prisma.sql`AND id <> ${exceptBookingId}` : Prisma.empty}
    ORDER BY "scheduledAt"`;
  return rows.map((row) => ({ start: row.start, end: row.end }));
}

export class PrismaAvailabilityRepository implements AvailabilityRepository {
  async getSchedule(providerId: string, query: ScheduleQuery): Promise<StoredSchedule> {
    const [provider, timeOff, busy] = await Promise.all([
      prisma.provider.findUnique({
        where: { id: providerId },
        select: {
          hoursSetAt: true,
          workingHours: {
            select: { weekday: true, startMinute: true, endMinute: true },
            orderBy: [{ weekday: "asc" }, { startMinute: "asc" }],
          },
        },
      }),
      prisma.timeOff.findMany({
        where: { providerId, endDate: { gte: query.timeOffFrom } },
        orderBy: { startDate: "asc" },
      }),
      findBusyPeriods(prisma, providerId, query.busyBetween.from, query.busyBetween.to, query.exceptBookingId),
    ]);
    return {
      hours: provider?.hoursSetAt ? provider.workingHours : null,
      timeOff: timeOff.map(
        (row): TimeOffPeriod => ({ id: row.id, startDate: row.startDate, endDate: row.endDate, note: row.note }),
      ),
      busy,
    };
  }

  async replaceHours(providerId: string, hours: DayHours[]): Promise<void> {
    await prisma.$transaction([
      prisma.workingHours.deleteMany({ where: { providerId } }),
      prisma.workingHours.createMany({ data: hours.map((day) => ({ providerId, ...day })) }),
      prisma.provider.update({ where: { id: providerId }, data: { hoursSetAt: new Date() } }),
    ]);
  }

  async addTimeOff(providerId: string, period: TimeOffPeriod): Promise<void> {
    await prisma.timeOff.create({
      data: {
        id: period.id,
        providerId,
        startDate: period.startDate,
        endDate: period.endDate,
        note: period.note,
      },
    });
  }

  async removeTimeOff(providerId: string, id: string): Promise<boolean> {
    const { count } = await prisma.timeOff.deleteMany({ where: { id, providerId } });
    return count > 0;
  }
}
