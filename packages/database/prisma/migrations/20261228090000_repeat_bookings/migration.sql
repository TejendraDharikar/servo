-- "RoomListing"."photoUrl" still isn't dropped (see 20261220150000_saved).
-- Repeating jobs: a series of bookings, and which series a booking belongs to. Existing bookings
-- belong to none.

-- CreateEnum
CREATE TYPE "RepeatEndReason" AS ENUM ('CUSTOMER', 'PROVIDER', 'DECLINED', 'NO_SHOW', 'UNAVAILABLE', 'SERVICE_GONE', 'ACCOUNT_DELETED');

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "seriesId" TEXT;

-- CreateTable
CREATE TABLE "BookingSeries" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "everyWeeks" INTEGER NOT NULL,
    "anchorAt" TIMESTAMP(3) NOT NULL,
    "address" TEXT NOT NULL,
    "details" TEXT,
    "endedAt" TIMESTAMP(3),
    "endReason" "RepeatEndReason",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BookingSeries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BookingSeries_customerId_idx" ON "BookingSeries"("customerId");

-- CreateIndex
CREATE INDEX "BookingSeries_providerId_idx" ON "BookingSeries"("providerId");

-- CreateIndex
CREATE INDEX "Booking_seriesId_idx" ON "Booking"("seriesId");

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "BookingSeries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingSeries" ADD CONSTRAINT "BookingSeries_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingSeries" ADD CONSTRAINT "BookingSeries_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "Provider"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingSeries" ADD CONSTRAINT "BookingSeries_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

