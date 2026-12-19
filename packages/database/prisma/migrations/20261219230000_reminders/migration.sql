-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "reminderSentAt" TIMESTAMP(3),
ADD COLUMN     "reviewNudgeSentAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "RentalRequest" ADD COLUMN     "reminderSentAt" TIMESTAMP(3),
ADD COLUMN     "reviewNudgeSentAt" TIMESTAMP(3);

-- Unused since durationMinutes replaced it, and off the schema since 20261219200000_uploaded_photos,
-- so the API running while this deploys no longer reads it.
ALTER TABLE "Service" DROP COLUMN "durationEstimate";

