-- Admins manage categories: order them, hide them, and every change is in the audit trail.

-- AlterEnum (adding several values in one migration needs PostgreSQL 12 or later)
ALTER TYPE "AdminActionType" ADD VALUE 'CREATE_CATEGORY';
ALTER TYPE "AdminActionType" ADD VALUE 'UPDATE_CATEGORY';
ALTER TYPE "AdminActionType" ADD VALUE 'HIDE_CATEGORY';
ALTER TYPE "AdminActionType" ADD VALUE 'SHOW_CATEGORY';
ALTER TYPE "AdminActionType" ADD VALUE 'DELETE_CATEGORY';
ALTER TYPE "AdminActionType" ADD VALUE 'REORDER_CATEGORIES';

-- AlterTable
ALTER TABLE "AdminAction" ADD COLUMN     "categoryId" TEXT;

-- AlterTable
ALTER TABLE "Category" ADD COLUMN     "isHidden" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "sortOrder" INTEGER NOT NULL DEFAULT 0;

-- Keep today's order (alphabetical) as the starting order.
UPDATE "Category" AS c
SET "sortOrder" = o.position
FROM (SELECT id, ROW_NUMBER() OVER (ORDER BY name) - 1 AS position FROM "Category") AS o
WHERE c.id = o.id;

-- CreateIndex
CREATE INDEX "AdminAction_categoryId_createdAt_idx" ON "AdminAction"("categoryId", "createdAt");
