import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { storedNameAfter, type PhotoStorage } from "../../application/ports/photo-storage.port.js";

/**
 * Keeps photos in a folder the API serves at /api/photos. Fine on one machine with a lasting
 * disk (docker-compose with a volume); on hosts whose disk is wiped on deploy, use S3 or R2.
 */
export class LocalPhotoStorage implements PhotoStorage {
  constructor(
    private readonly directory: string,
    /** Address the folder is served at, e.g. "http://localhost:3001/api/photos". */
    private readonly publicUrl: string,
  ) {}

  async save(name: string, bytes: Uint8Array): Promise<string> {
    await mkdir(this.directory, { recursive: true });
    // "wx": names are random, so an existing file means something is wrong; never overwrite.
    await writeFile(path.join(this.directory, path.basename(name)), bytes, { flag: "wx" });
    return `${this.publicUrl}/${encodeURIComponent(name)}`;
  }

  async remove(name: string): Promise<void> {
    await rm(path.join(this.directory, path.basename(name)), { force: true });
  }

  nameOf(url: string): string | null {
    return storedNameAfter(url, `${this.publicUrl}/`);
  }
}
