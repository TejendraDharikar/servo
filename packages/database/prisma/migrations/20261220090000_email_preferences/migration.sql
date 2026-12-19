-- AlterTable
ALTER TABLE "User" ADD COLUMN     "emailMessages" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "emailReminders" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "emailReviews" BOOLEAN NOT NULL DEFAULT true;

