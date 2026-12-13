-- AlterTable
ALTER TABLE "RentalRequest" ADD COLUMN     "deposit" DECIMAL(10,2),
ADD COLUMN     "houseRules" TEXT;

-- Existing stays take the room's current terms, the closest record of what was agreed.
UPDATE "RentalRequest" r
SET "deposit" = l."deposit", "houseRules" = l."houseRules"
FROM "RoomListing" l
WHERE l."id" = r."listingId";
