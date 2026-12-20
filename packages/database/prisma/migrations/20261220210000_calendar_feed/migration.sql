-- "RoomListing"."photoUrl" still isn't dropped (see 20261220150000_saved).

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "calendarFeedOn" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "calendarFeedVersion" INTEGER NOT NULL DEFAULT 0;
