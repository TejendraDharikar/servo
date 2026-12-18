import { createHash } from "node:crypto";
import type { PhotoStorage } from "../../application/ports/photo-storage.port.js";
import type { PhotoType } from "../../domain/values/photo.js";

export interface CloudinaryCredentials {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

/**
 * Reads Cloudinary's "API environment variable", cloudinary://<api key>:<api secret>@<cloud name>,
 * as the dashboard shows it (a leading "CLOUDINARY_URL=" pasted along with it is ignored).
 * Null if it isn't in that form.
 */
export function parseCloudinaryUrl(value: string): CloudinaryCredentials | null {
  const match = /^(?:CLOUDINARY_URL=)?cloudinary:\/\/([^:@/\s]+):([^@/\s]+)@([^/?#\s]+)\/?$/.exec(value.trim());
  if (!match) return null;
  const [, apiKey, apiSecret, cloudName] = match;
  return { apiKey: decodeURIComponent(apiKey), apiSecret: decodeURIComponent(apiSecret), cloudName };
}

/**
 * Cloudinary's upload signature: every signed field as name=value, sorted by name, joined
 * with "&", with the API secret appended, hashed with SHA-1 (hex). `file`, `api_key`,
 * `cloud_name` and `resource_type` are never signed.
 */
export function cloudinarySignature(params: Record<string, string | number>, apiSecret: string): string {
  const toSign = Object.keys(params)
    .sort()
    .map((name) => `${name}=${params[name]}`)
    .join("&");
  return createHash("sha1").update(toSign + apiSecret).digest("hex");
}

/** Every photo's public id starts with this, so Servo's photos are easy to find in the account. */
const FOLDER = "servo";

/** Uploads to Cloudinary with a signed request; returns the photo's https address. */
export class CloudinaryPhotoStorage implements PhotoStorage {
  constructor(
    private readonly credentials: CloudinaryCredentials,
    /** Tests pass their own. */
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async save(name: string, bytes: Uint8Array, type: PhotoType): Promise<string> {
    // Only fields that work the same in both folder modes: in "fixed" accounts the path also
    // makes the folder; in "dynamic" ones it's just the address.
    const params = {
      public_id: `${FOLDER}/${name.replace(/\.[a-z0-9]+$/i, "")}`,
      timestamp: Math.floor(Date.now() / 1000),
    };
    const form = new FormData();
    form.set("file", new Blob([new Uint8Array(bytes)], { type }), name);
    form.set("api_key", this.credentials.apiKey);
    form.set("public_id", params.public_id);
    form.set("timestamp", String(params.timestamp));
    form.set("signature", cloudinarySignature(params, this.credentials.apiSecret));

    const response = await this.fetchFn(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(this.credentials.cloudName)}/image/upload`,
      { method: "POST", body: form, signal: AbortSignal.timeout(20_000) },
    );
    const body = (await response.json().catch(() => null)) as {
      secure_url?: string;
      error?: { message?: string };
    } | null;
    if (!response.ok || !body?.secure_url) {
      const reason = body?.error?.message ?? "no photo address in the reply";
      throw new Error(`Photo upload to Cloudinary failed (${response.status}): ${reason}`);
    }
    return body.secure_url;
  }
}
