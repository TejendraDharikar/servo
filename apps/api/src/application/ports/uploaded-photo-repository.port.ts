/** A photo someone uploaded (see the UploadedPhoto model). */
export interface UploadedPhotoRecord {
  id: string;
  name: string;
  url: string;
  unusedSince: Date | null;
  createdAt: Date;
}

/**
 * Keeps track of uploaded photos. A photo is in use while a pro's avatar, a service's photo or
 * a room's photo has its address.
 */
export interface UploadedPhotoRepository {
  /** A new upload: unused until it's saved somewhere. */
  add(photo: { name: string; url: string }, at: Date): Promise<void>;
  /** Addresses in use that aren't tracked yet: photos uploaded before uploads were recorded, or seeded pictures. */
  untrackedInUse(): Promise<string[]>;
  /** Starts tracking photos found in use. Ones already tracked are skipped. */
  adopt(photos: { name: string; url: string }[]): Promise<void>;
  /** Clears `unusedSince` on photos in use, and sets it to `now` on unused ones that didn't have it. */
  markUsage(now: Date): Promise<void>;
  /**
   * Removes up to `limit` photos unused since before `before` and still unused right now, and
   * returns them, so their files can be deleted. One whose file can't be deleted goes back with `restore`.
   */
  claimUnused(before: Date, limit: number): Promise<UploadedPhotoRecord[]>;
  restore(photo: UploadedPhotoRecord): Promise<void>;
}
