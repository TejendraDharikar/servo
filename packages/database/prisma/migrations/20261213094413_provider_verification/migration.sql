-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AdminActionType" ADD VALUE 'VERIFY_PROVIDER';
ALTER TYPE "AdminActionType" ADD VALUE 'UNVERIFY_PROVIDER';

-- AlterTable
ALTER TABLE "AdminAction" ADD COLUMN     "providerId" TEXT;

-- AlterTable
ALTER TABLE "Provider" ADD COLUMN     "verifiedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "AdminAction_providerId_createdAt_idx" ON "AdminAction"("providerId", "createdAt");

-- Providers already marked verified (seed data) get a verification time.
UPDATE "Provider" SET "verifiedAt" = "updatedAt" WHERE "isVerified" = true;
