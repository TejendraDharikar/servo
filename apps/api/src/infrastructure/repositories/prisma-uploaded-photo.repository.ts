import { prisma, Prisma } from "@servo/database";
import type {
  UploadedPhotoRecord,
  UploadedPhotoRepository,
} from "../../application/ports/uploaded-photo-repository.port.js";

/** True while a pro's avatar, a service or a room uses the photo `u`. */
const IN_USE = Prisma.sql`(
  EXISTS (SELECT 1 FROM "Provider" p WHERE p."avatarUrl" = u."url")
  OR EXISTS (SELECT 1 FROM "Service" s WHERE s."imageUrl" = u."url")
  OR EXISTS (SELECT 1 FROM "RoomListing" r WHERE u."url" = ANY(r."photos"))
)`;

export class PrismaUploadedPhotoRepository implements UploadedPhotoRepository {
  async add(photo: { name: string; url: string }, at: Date): Promise<void> {
    await prisma.uploadedPhoto.create({ data: { ...photo, unusedSince: at, createdAt: at } });
  }

  async untrackedInUse(): Promise<string[]> {
    const rows = await prisma.$queryRaw<{ url: string }[]>`
      SELECT DISTINCT used."url" FROM (
        SELECT "avatarUrl" AS "url" FROM "Provider"
        UNION SELECT "imageUrl" FROM "Service"
        UNION SELECT unnest("photos") FROM "RoomListing"
      ) used
      WHERE used."url" IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM "UploadedPhoto" t WHERE t."url" = used."url")`;
    return rows.map((row) => row.url);
  }

  async adopt(photos: { name: string; url: string }[]): Promise<void> {
    if (photos.length === 0) return;
    await prisma.uploadedPhoto.createMany({ data: photos, skipDuplicates: true });
  }

  async markUsage(now: Date): Promise<void> {
    await prisma.$executeRaw`
      UPDATE "UploadedPhoto" u SET "unusedSince" = NULL WHERE u."unusedSince" IS NOT NULL AND ${IN_USE}`;
    await prisma.$executeRaw`
      UPDATE "UploadedPhoto" u SET "unusedSince" = ${now} WHERE u."unusedSince" IS NULL AND NOT ${IN_USE}`;
  }

  async claimUnused(before: Date, limit: number): Promise<UploadedPhotoRecord[]> {
    // One statement: a photo saved somewhere a moment ago is in use again and isn't taken.
    // SKIP LOCKED lets two API instances sweep at once without taking the same photo.
    return prisma.$queryRaw<UploadedPhotoRecord[]>`
      DELETE FROM "UploadedPhoto" u
      WHERE u."id" IN (
        SELECT c."id" FROM "UploadedPhoto" c
        WHERE c."unusedSince" < ${before}
        ORDER BY c."unusedSince"
        LIMIT ${limit}
        FOR UPDATE SKIP LOCKED
      )
      AND NOT ${IN_USE}
      RETURNING u."id", u."name", u."url", u."unusedSince", u."createdAt"`;
  }

  async restore(photo: UploadedPhotoRecord): Promise<void> {
    await prisma.uploadedPhoto.upsert({ where: { id: photo.id }, create: photo, update: {} });
  }
}
