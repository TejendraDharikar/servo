import { AwsClient } from "aws4fetch";
import { storedNameAfter, type PhotoStorage } from "../../application/ports/photo-storage.port.js";
import type { PhotoType } from "../../domain/values/photo.js";

export interface S3PhotoStorageOptions {
  /** e.g. "https://<account>.r2.cloudflarestorage.com" for R2, "https://s3.<region>.amazonaws.com" for S3. */
  endpoint: string;
  bucket: string;
  /** "auto" for R2. */
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  /** Public address of the bucket, e.g. an R2 custom domain: "https://photos.example.com". */
  publicUrl: string;
}

/** Uploads to an S3-compatible bucket (Cloudflare R2, AWS S3, MinIO, ...) that is publicly readable. */
export class S3PhotoStorage implements PhotoStorage {
  private readonly client: AwsClient;

  constructor(private readonly options: S3PhotoStorageOptions) {
    this.client = new AwsClient({
      accessKeyId: options.accessKeyId,
      secretAccessKey: options.secretAccessKey,
      region: options.region,
      service: "s3",
    });
  }

  async save(name: string, bytes: Uint8Array, type: PhotoType): Promise<string> {
    const key = `photos/${encodeURIComponent(name)}`;
    const response = await this.client.fetch(this.objectUrl(name), {
      method: "PUT",
      body: new Uint8Array(bytes),
      headers: {
        "Content-Type": type,
        // Names are never reused, so browsers and CDNs can keep a photo forever.
        "Cache-Control": "public, max-age=31536000, immutable",
      },
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 300);
      throw new Error(`Photo upload to storage failed (${response.status}): ${detail}`);
    }
    return `${this.options.publicUrl}/${key}`;
  }

  async remove(name: string): Promise<void> {
    const response = await this.client.fetch(this.objectUrl(name), {
      method: "DELETE",
      signal: AbortSignal.timeout(20_000),
    });
    // S3 answers 204 whether or not the photo was there; some compatible stores say 404.
    if (!response.ok && response.status !== 404) {
      const detail = (await response.text()).slice(0, 300);
      throw new Error(`Deleting a photo from storage failed (${response.status}): ${detail}`);
    }
  }

  nameOf(url: string): string | null {
    return storedNameAfter(url, `${this.options.publicUrl}/photos/`);
  }

  private objectUrl(name: string): string {
    return `${this.options.endpoint}/${this.options.bucket}/photos/${encodeURIComponent(name)}`;
  }
}
