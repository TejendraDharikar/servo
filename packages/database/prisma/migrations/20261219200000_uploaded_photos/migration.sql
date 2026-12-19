-- "Service"."durationEstimate" is no longer in the schema but stays for now: the API still
-- running while this deploys reads it. The next migration made from the schema drops it.

-- CreateTable
CREATE TABLE "UploadedPhoto" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "unusedSince" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UploadedPhoto_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UploadedPhoto_name_key" ON "UploadedPhoto"("name");

-- CreateIndex
CREATE UNIQUE INDEX "UploadedPhoto_url_key" ON "UploadedPhoto"("url");

-- CreateIndex
CREATE INDEX "UploadedPhoto_unusedSince_idx" ON "UploadedPhoto"("unusedSince");

