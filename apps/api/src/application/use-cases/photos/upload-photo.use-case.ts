import { randomUUID } from "node:crypto";
import type { UploadedPhotoDto } from "@servo/contracts";
import type { UseCase } from "../../common/use-case.interface.js";
import type { PhotoStorage } from "../../ports/photo-storage.port.js";
import { PHOTO_EXTENSIONS, PHOTO_MAX_BYTES, detectPhotoType } from "../../../domain/values/photo.js";
import { ValidationError } from "../../../domain/errors/validation.error.js";

export interface UploadPhotoUseCase extends UseCase<{ bytes: Uint8Array }, UploadedPhotoDto> {}

/**
 * Stores a photo under a random name and returns its address, which the person then saves
 * as their avatar, a service photo or a room photo.
 */
export class UploadPhoto implements UploadPhotoUseCase {
  constructor(private readonly storage: PhotoStorage) {}

  async execute({ bytes }: { bytes: Uint8Array }): Promise<UploadedPhotoDto> {
    if (bytes.length === 0) throw new ValidationError("Choose a photo to upload.");
    if (bytes.length > PHOTO_MAX_BYTES) throw new ValidationError("Photos can be at most 5 MB.");
    const type = detectPhotoType(bytes);
    if (!type) throw new ValidationError("Upload a JPEG, PNG or WebP photo.");
    const url = await this.storage.save(`${randomUUID()}.${PHOTO_EXTENSIONS[type]}`, bytes, type);
    return { url };
  }
}
