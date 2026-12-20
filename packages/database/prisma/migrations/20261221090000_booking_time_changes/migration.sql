-- "RoomListing"."photoUrl" still isn't dropped (see 20261220150000_saved).

-- CreateEnum
CREATE TYPE "BookingSide" AS ENUM ('CUSTOMER', 'PROVIDER');

-- CreateEnum
CREATE TYPE "BookingTimeChangeStatus" AS ENUM ('PROPOSED', 'ACCEPTED', 'DECLINED', 'WITHDRAWN', 'EXPIRED');

-- CreateTable
CREATE TABLE "BookingTimeChange" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "fromAt" TIMESTAMP(3) NOT NULL,
    "toAt" TIMESTAMP(3) NOT NULL,
    "proposedBy" "BookingSide" NOT NULL,
    "status" "BookingTimeChangeStatus" NOT NULL DEFAULT 'PROPOSED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),

    CONSTRAINT "BookingTimeChange_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BookingTimeChange_bookingId_createdAt_idx" ON "BookingTimeChange"("bookingId", "createdAt");

-- AddForeignKey
ALTER TABLE "BookingTimeChange" ADD CONSTRAINT "BookingTimeChange_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

