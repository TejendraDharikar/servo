-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "durationMinutes" INTEGER NOT NULL DEFAULT 120;

-- AlterTable
ALTER TABLE "Provider" ADD COLUMN     "hoursSetAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Service" ADD COLUMN     "durationMinutes" INTEGER NOT NULL DEFAULT 120;

-- CreateTable
CREATE TABLE "WorkingHours" (
    "id" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "weekday" INTEGER NOT NULL,
    "startMinute" INTEGER NOT NULL,
    "endMinute" INTEGER NOT NULL,

    CONSTRAINT "WorkingHours_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TimeOff" (
    "id" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TimeOff_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WorkingHours_providerId_weekday_key" ON "WorkingHours"("providerId", "weekday");

-- CreateIndex
CREATE INDEX "TimeOff_providerId_endDate_idx" ON "TimeOff"("providerId", "endDate");

-- AddForeignKey
ALTER TABLE "WorkingHours" ADD CONSTRAINT "WorkingHours_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "Provider"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimeOff" ADD CONSTRAINT "TimeOff_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "Provider"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: read each service's old free-text duration ("2 - 3 hours", "45 min", "1 day")
-- as its longest estimate, rounded to 15 minutes, between 30 minutes and 10 hours.
-- "A day" counts as 8 hours. Text without a number keeps the 2-hour default.
WITH parsed AS (
  SELECT
    id,
    lower("durationEstimate") AS text,
    (SELECT max(m[1]::numeric) FROM regexp_matches("durationEstimate", '(\d+(?:\.\d+)?)', 'g') AS m) AS amount
  FROM "Service"
  WHERE "durationEstimate" IS NOT NULL
)
UPDATE "Service" AS s
SET "durationMinutes" = LEAST(600, GREATEST(30, (round(
  CASE
    WHEN p.text LIKE '%min%' THEN p.amount
    WHEN p.text LIKE '%day%' THEN p.amount * 480
    ELSE p.amount * 60
  END / 15) * 15)::int))
FROM parsed AS p
WHERE s.id = p.id AND p.amount IS NOT NULL;

-- Existing bookings take their service's length.
UPDATE "Booking" AS b
SET "durationMinutes" = s."durationMinutes"
FROM "Service" AS s
WHERE b."serviceId" = s.id;
