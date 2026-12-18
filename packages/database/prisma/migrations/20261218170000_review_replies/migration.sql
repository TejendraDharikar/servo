-- Customers can edit their reviews, and providers can reply to them.
ALTER TABLE "Review" ADD COLUMN "editedAt" TIMESTAMP(3),
ADD COLUMN "reply" TEXT,
ADD COLUMN "repliedAt" TIMESTAMP(3);
