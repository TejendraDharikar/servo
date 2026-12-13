-- CreateEnum
CREATE TYPE "ReviewAuthor" AS ENUM ('RENTER', 'HOST');

-- AlterTable
ALTER TABLE "RentalRequest" ADD COLUMN     "endedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "StayReview" (
    "id" TEXT NOT NULL,
    "rentalId" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "hostId" TEXT NOT NULL,
    "renterId" TEXT NOT NULL,
    "author" "ReviewAuthor" NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "publishedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StayReview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StayReview_listingId_author_publishedAt_idx" ON "StayReview"("listingId", "author", "publishedAt");

-- CreateIndex
CREATE INDEX "StayReview_hostId_author_publishedAt_idx" ON "StayReview"("hostId", "author", "publishedAt");

-- CreateIndex
CREATE INDEX "StayReview_renterId_author_publishedAt_idx" ON "StayReview"("renterId", "author", "publishedAt");

-- CreateIndex
CREATE UNIQUE INDEX "StayReview_rentalId_author_key" ON "StayReview"("rentalId", "author");

-- AddForeignKey
ALTER TABLE "StayReview" ADD CONSTRAINT "StayReview_rentalId_fkey" FOREIGN KEY ("rentalId") REFERENCES "RentalRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StayReview" ADD CONSTRAINT "StayReview_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "RoomListing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StayReview" ADD CONSTRAINT "StayReview_hostId_fkey" FOREIGN KEY ("hostId") REFERENCES "HostProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StayReview" ADD CONSTRAINT "StayReview_renterId_fkey" FOREIGN KEY ("renterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Stays that ended before this column existed: the last change to the row is when it ended.
UPDATE "RentalRequest" SET "endedAt" = "updatedAt" WHERE "status" = 'ENDED' AND "endedAt" IS NULL;
