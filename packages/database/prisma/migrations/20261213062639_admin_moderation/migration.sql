-- CreateEnum
CREATE TYPE "AdminActionType" AS ENUM ('SUSPEND_ROOM', 'RESTORE_ROOM', 'DISMISS_REPORTS', 'VERIFY_HOST', 'UNVERIFY_HOST', 'SUSPEND_HOST', 'RESTORE_HOST');

-- AlterTable
ALTER TABLE "HostProfile" ADD COLUMN     "suspendedAt" TIMESTAMP(3),
ADD COLUMN     "suspensionReason" TEXT,
ADD COLUMN     "verifiedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ListingReport" ADD COLUMN     "reviewedAt" TIMESTAMP(3),
ADD COLUMN     "reviewedById" TEXT;

-- AlterTable
ALTER TABLE "RoomListing" ADD COLUMN     "suspendedAt" TIMESTAMP(3),
ADD COLUMN     "suspensionReason" TEXT;

-- CreateTable
CREATE TABLE "AdminAction" (
    "id" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "type" "AdminActionType" NOT NULL,
    "listingId" TEXT,
    "hostId" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminAction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AdminAction_listingId_createdAt_idx" ON "AdminAction"("listingId", "createdAt");

-- CreateIndex
CREATE INDEX "AdminAction_hostId_createdAt_idx" ON "AdminAction"("hostId", "createdAt");

-- AddForeignKey
ALTER TABLE "ListingReport" ADD CONSTRAINT "ListingReport_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdminAction" ADD CONSTRAINT "AdminAction_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Hosts verified before this column existed (e.g. demo data): count them as verified when they joined.
UPDATE "HostProfile" SET "verifiedAt" = "createdAt" WHERE "isVerified" AND "verifiedAt" IS NULL;
