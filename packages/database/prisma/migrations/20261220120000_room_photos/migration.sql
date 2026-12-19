-- AlterTable
ALTER TABLE "RoomListing" ADD COLUMN     "photos" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Each room's one photo becomes the first (the cover) of its photos.
UPDATE "RoomListing" SET "photos" = ARRAY["photoUrl"] WHERE "photoUrl" IS NOT NULL;

-- "photoUrl" is off the schema but stays for now, so the API still running while this deploys
-- doesn't break. The next migration drops it.
