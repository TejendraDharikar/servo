import type {
  UploadedPhotoRecord,
  UploadedPhotoRepository,
} from "../../src/application/ports/uploaded-photo-repository.port.js";

/** In memory; `inUse` holds the addresses profiles, services and rooms use. */
export class FakeUploadedPhotos implements UploadedPhotoRepository {
  readonly rows = new Map<string, UploadedPhotoRecord>();
  readonly inUse = new Set<string>();
  private nextId = 1;

  async add(photo: { name: string; url: string }, at: Date) {
    const id = String(this.nextId++);
    this.rows.set(id, { id, ...photo, unusedSince: at, createdAt: at });
  }
  async untrackedInUse() {
    const tracked = new Set([...this.rows.values()].map((r) => r.url));
    return [...this.inUse].filter((url) => !tracked.has(url));
  }
  async adopt(photos: { name: string; url: string }[]) {
    for (const photo of photos) {
      if ([...this.rows.values()].some((r) => r.url === photo.url)) continue;
      const id = String(this.nextId++);
      this.rows.set(id, { id, ...photo, unusedSince: null, createdAt: new Date(0) });
    }
  }
  async markUsage(now: Date) {
    for (const row of this.rows.values()) {
      if (this.inUse.has(row.url)) row.unusedSince = null;
      else row.unusedSince ??= now;
    }
  }
  async claimUnused(before: Date, limit: number) {
    const claimed = [...this.rows.values()]
      .filter((r) => r.unusedSince && r.unusedSince < before && !this.inUse.has(r.url))
      .slice(0, limit);
    for (const row of claimed) this.rows.delete(row.id);
    return claimed;
  }
  async restore(photo: UploadedPhotoRecord) {
    this.rows.set(photo.id, photo);
  }
  byUrl(url: string) {
    return [...this.rows.values()].find((r) => r.url === url);
  }
}
