-- A day can have several working windows (e.g. a lunch break between two).
-- Existing rows have one window per day, so they already satisfy the new key.

-- DropIndex
DROP INDEX "WorkingHours_providerId_weekday_key";

-- CreateIndex
CREATE UNIQUE INDEX "WorkingHours_providerId_weekday_startMinute_key" ON "WorkingHours"("providerId", "weekday", "startMinute");
