import { storedNameAfter, type PhotoStorage } from "../../application/ports/photo-storage.port.js";
import type { PhotoType } from "../../domain/values/photo.js";

const ADDRESS = "https://photos.test/";

/** For tests: keeps photos in memory. */
export class MemoryPhotoStorage implements PhotoStorage {
  readonly saved = new Map<string, { bytes: Uint8Array; type: PhotoType }>();
  /** Names `remove` fails for, to test what happens when storage can't delete. */
  readonly failToRemove = new Set<string>();

  async save(name: string, bytes: Uint8Array, type: PhotoType): Promise<string> {
    this.saved.set(name, { bytes, type });
    return `${ADDRESS}${name}`;
  }

  async remove(name: string): Promise<void> {
    if (this.failToRemove.has(name)) throw new Error(`can't remove ${name}`);
    this.saved.delete(name);
  }

  nameOf(url: string): string | null {
    return storedNameAfter(url, ADDRESS);
  }
}
