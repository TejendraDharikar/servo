import type { PhotoStorage } from "../../ports/photo-storage.port.js";
import type { UploadedPhotoRepository } from "../../ports/uploaded-photo-repository.port.js";

/** How long a photo stays after it was uploaded and not used, or stopped being used. */
export const PHOTO_UNUSED_GRACE_MS = 24 * 60 * 60 * 1000;
/** Photos deleted per batch; a sweep keeps going until none are left. */
const BATCH = 100;

export interface PhotoSweepResult {
  /** Photos in use from before uploads were recorded, now tracked. */
  adopted: number;
  /** Photos deleted from storage. */
  removed: number;
  /** Photos storage couldn't delete; they're kept and tried again next sweep. */
  failed: number;
}

/**
 * Deletes uploaded photos nobody uses: never saved anywhere, replaced by another photo, or left
 * behind by a deleted service, room or account. A photo goes once it has been unused for a day,
 * which leaves time to finish a form and for cached pages to stop showing a replaced photo.
 */
export class SweepPhotos {
  constructor(
    private readonly storage: PhotoStorage,
    private readonly photos: UploadedPhotoRepository,
    private readonly now: () => Date = () => new Date(),
    private readonly onError: (error: unknown, photo: { name: string }) => void = () => {},
  ) {}

  async execute(): Promise<PhotoSweepResult> {
    // Photos uploaded before uploads were recorded: track the ones this storage handed out,
    // so they're deleted later if they're replaced. Seeded pictures from other sites are left alone.
    const adoptable = (await this.photos.untrackedInUse()).flatMap((url) => {
      const name = this.storage.nameOf(url);
      return name ? [{ name, url }] : [];
    });
    await this.photos.adopt(adoptable);

    const now = this.now();
    await this.photos.markUsage(now);

    const result: PhotoSweepResult = { adopted: adoptable.length, removed: 0, failed: 0 };
    const before = new Date(now.getTime() - PHOTO_UNUSED_GRACE_MS);
    for (;;) {
      const claimed = await this.photos.claimUnused(before, BATCH);
      for (const photo of claimed) {
        try {
          await this.storage.remove(photo.name);
          result.removed++;
        } catch (error) {
          // Keep it for the next sweep, a day later, so a storage outage doesn't loop.
          await this.photos.restore({ ...photo, unusedSince: now });
          this.onError(error, photo);
          result.failed++;
        }
      }
      if (claimed.length < BATCH) return result;
    }
  }
}
