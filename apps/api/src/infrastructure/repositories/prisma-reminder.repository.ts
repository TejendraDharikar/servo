import { prisma } from "@servo/database";
import type { ReminderRepository } from "../../application/ports/reminder-repository.port.js";

// Raw SQL on purpose: marking a reminder sent must not move "updatedAt", which stands in for
// when a job was completed (Prisma's client would bump it; plain UPDATEs don't).
// FOR UPDATE SKIP LOCKED lets several API instances run the job at once without sending twice.

export class PrismaReminderRepository implements ReminderRepository {
  async claimJobReminders(window: { from: Date; to: Date }, bookedAheadMs: number, now: Date): Promise<string[]> {
    const rows = await prisma.$queryRaw<{ id: string }[]>`
      UPDATE "Booking" SET "reminderSentAt" = ${now}
      WHERE "id" IN (
        SELECT b."id" FROM "Booking" b
        WHERE b."status" = 'ACCEPTED'
          AND b."reminderSentAt" IS NULL
          AND b."scheduledAt" > ${window.from} AND b."scheduledAt" <= ${window.to}
          -- Booked, or last moved, well ahead: a time agreed at short notice needs no reminder.
          AND GREATEST(
                b."createdAt",
                (SELECT MAX(tc."decidedAt") FROM "BookingTimeChange" tc
                 WHERE tc."bookingId" = b."id" AND tc."status" = 'ACCEPTED')
              ) <= b."scheduledAt" - make_interval(secs => ${bookedAheadMs / 1000}::double precision)
        FOR UPDATE SKIP LOCKED
      )
      RETURNING "id"`;
    return rows.map((row) => row.id);
  }

  async claimMoveInReminders(day: string, requestedBefore: Date, now: Date): Promise<string[]> {
    const rows = await prisma.$queryRaw<{ id: string }[]>`
      UPDATE "RentalRequest" SET "reminderSentAt" = ${now}
      WHERE "id" IN (
        SELECT r."id" FROM "RentalRequest" r
        WHERE r."status" = 'ACCEPTED'
          AND r."reminderSentAt" IS NULL
          AND r."startDate" = ${day}::date
          AND r."createdAt" < ${requestedBefore}
        FOR UPDATE SKIP LOCKED
      )
      RETURNING "id"`;
    return rows.map((row) => row.id);
  }

  async claimJobReviewNudges(finished: { from: Date; to: Date }, now: Date): Promise<string[]> {
    const rows = await prisma.$queryRaw<{ id: string }[]>`
      UPDATE "Booking" SET "reviewNudgeSentAt" = ${now}
      WHERE "id" IN (
        SELECT b."id" FROM "Booking" b
        WHERE b."status" = 'COMPLETED'
          AND b."reviewNudgeSentAt" IS NULL
          AND b."updatedAt" >= ${finished.from} AND b."updatedAt" < ${finished.to}
          AND NOT EXISTS (SELECT 1 FROM "Review" v WHERE v."bookingId" = b."id")
        FOR UPDATE SKIP LOCKED
      )
      RETURNING "id"`;
    return rows.map((row) => row.id);
  }

  async claimNoShowNudges(started: { from: Date; to: Date }, now: Date): Promise<string[]> {
    const rows = await prisma.$queryRaw<{ id: string }[]>`
      UPDATE "Booking" SET "noShowNudgeSentAt" = ${now}
      WHERE "id" IN (
        SELECT b."id" FROM "Booking" b
        WHERE b."status" = 'ACCEPTED'
          AND b."noShowNudgeSentAt" IS NULL
          AND b."scheduledAt" > ${started.from} AND b."scheduledAt" <= ${started.to}
        FOR UPDATE SKIP LOCKED
      )
      RETURNING "id"`;
    return rows.map((row) => row.id);
  }

  async claimStayReviewNudges(
    ended: { from: Date; to: Date },
    now: Date,
  ): Promise<{ id: string; renterReviewed: boolean; hostReviewed: boolean }[]> {
    return prisma.$queryRaw<{ id: string; renterReviewed: boolean; hostReviewed: boolean }[]>`
      UPDATE "RentalRequest" r SET "reviewNudgeSentAt" = ${now}
      WHERE r."id" IN (
        SELECT c."id" FROM "RentalRequest" c
        WHERE c."status" = 'ENDED'
          AND c."reviewNudgeSentAt" IS NULL
          AND c."endedAt" >= ${ended.from} AND c."endedAt" < ${ended.to}
          AND (SELECT count(*) FROM "StayReview" v WHERE v."rentalId" = c."id") < 2
        FOR UPDATE SKIP LOCKED
      )
      RETURNING r."id",
        EXISTS (SELECT 1 FROM "StayReview" v WHERE v."rentalId" = r."id" AND v."author" = 'RENTER') AS "renterReviewed",
        EXISTS (SELECT 1 FROM "StayReview" v WHERE v."rentalId" = r."id" AND v."author" = 'HOST') AS "hostReviewed"`;
  }
}
