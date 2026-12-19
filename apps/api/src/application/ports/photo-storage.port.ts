import type { PhotoType } from "../../domain/values/photo.js";

export interface PhotoStorage {
  /** Stores a photo under `name` (unique, with its extension) and returns its public address. */
  save(name: string, bytes: Uint8Array, type: PhotoType): Promise<string>;
  /** Deletes the photo stored under `name`. One that's already gone is fine. */
  remove(name: string): Promise<void>;
  /**
   * The name a photo at this address was stored under, or null when the address isn't one this
   * storage handed out (a seeded picture from another site, or another storage's photo).
   */
  nameOf(url: string): string | null;
}

/** Names `UploadPhoto` gives photos: a random UUID and the extension. */
export const STORED_PHOTO_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:jpg|png|webp)$/;

/** The stored name at the end of `url` when it starts with `prefix` and nothing else follows. */
export function storedNameAfter(url: string, prefix: string): string | null {
  if (!url.startsWith(prefix)) return null;
  let name: string;
  try {
    name = decodeURIComponent(url.slice(prefix.length));
  } catch {
    return null;
  }
  return STORED_PHOTO_NAME.test(name) ? name : null;
}
