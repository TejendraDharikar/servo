-- "RoomListing"."photoUrl" still isn't dropped (see 20261220150000_saved).
-- No-shows: either side can report that the other didn't turn up for an accepted job, and the
-- other side can dispute it once. Nothing existing is changed.

-- AlterEnum
ALTER TYPE "BookingStatus" ADD VALUE 'NO_SHOW';

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "noShowDisputeNote" TEXT,
ADD COLUMN     "noShowDisputedAt" TIMESTAMP(3),
ADD COLUMN     "noShowNote" TEXT,
ADD COLUMN     "noShowNudgeSentAt" TIMESTAMP(3),
ADD COLUMN     "noShowReportedAt" TIMESTAMP(3),
ADD COLUMN     "noShowReportedBy" "BookingSide";

-- CreateIndex
CREATE INDEX "Booking_providerId_noShowReportedBy_noShowReportedAt_idx" ON "Booking"("providerId", "noShowReportedBy", "noShowReportedAt");

-- CreateIndex
CREATE INDEX "Booking_customerId_noShowReportedBy_noShowReportedAt_idx" ON "Booking"("customerId", "noShowReportedBy", "noShowReportedAt");
