import type { PhotoType } from "../../domain/values/photo.js";

export interface PhotoStorage {
  /** Stores a photo under `name` (unique, with its extension) and returns its public address. */
  save(name: string, bytes: Uint8Array, type: PhotoType): Promise<string>;
}
