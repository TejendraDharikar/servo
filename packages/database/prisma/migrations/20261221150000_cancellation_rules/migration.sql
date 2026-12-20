-- "RoomListing"."photoUrl" still isn't dropped (see 20261220150000_saved).
-- Bookings made before this have no cancellation window (cancelWindowHours is null), so
-- cancelling them never counts as late.

-- CreateEnum
CREATE TYPE "CancellationPolicy" AS ENUM ('FLEXIBLE', 'STANDARD', 'STRICT');

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "cancelReason" TEXT,
ADD COLUMN     "cancelWindowHours" INTEGER,
ADD COLUMN     "cancelledAt" TIMESTAMP(3),
ADD COLUMN     "cancelledBy" "BookingSide",
ADD COLUMN     "cancelledLate" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Provider" ADD COLUMN     "cancellationPolicy" "CancellationPolicy" NOT NULL DEFAULT 'STANDARD';

-- CreateIndex
CREATE INDEX "Booking_providerId_cancelledLate_cancelledAt_idx" ON "Booking"("providerId", "cancelledLate", "cancelledAt");

-- CreateIndex
CREATE INDEX "Booking_customerId_cancelledLate_cancelledAt_idx" ON "Booking"("customerId", "cancelledLate", "cancelledAt");
