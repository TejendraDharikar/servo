import type { PhotoStorage } from "../../application/ports/photo-storage.port.js";
import type { PhotoType } from "../../domain/values/photo.js";

/** For tests: keeps photos in memory. */
export class MemoryPhotoStorage implements PhotoStorage {
  readonly saved = new Map<string, { bytes: Uint8Array; type: PhotoType }>();

  async save(name: string, bytes: Uint8Array, type: PhotoType): Promise<string> {
    this.saved.set(name, { bytes, type });
    return `https://photos.test/${name}`;
  }
}
