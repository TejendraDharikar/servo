import { describe, expect, it } from "vitest";
import { UploadPhoto } from "../../src/application/use-cases/photos/upload-photo.use-case.js";
import { PHOTO_MAX_BYTES, detectPhotoType } from "../../src/domain/values/photo.js";
import { ValidationError } from "../../src/domain/errors/validation.error.js";
import { MemoryPhotoStorage } from "../../src/infrastructure/photos/memory-photo-storage.js";
import { FakeUploadedPhotos } from "./fake-uploaded-photos.js";

const bytes = (...values: number[]) => new Uint8Array([...values, 0, 0, 0, 0]);
const ascii = (text: string) => [...text].map((c) => c.charCodeAt(0));

const JPEG = bytes(0xff, 0xd8, 0xff, 0xe0);
const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
const WEBP = bytes(...ascii("RIFF"), 1, 2, 3, 4, ...ascii("WEBP"));

describe("detectPhotoType", () => {
  it("knows JPEG, PNG and WebP by their first bytes", () => {
    expect(detectPhotoType(JPEG)).toBe("image/jpeg");
    expect(detectPhotoType(PNG)).toBe("image/png");
    expect(detectPhotoType(WEBP)).toBe("image/webp");
  });

  it("refuses anything else, whatever it's called", () => {
    expect(detectPhotoType(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'/>"))).toBeNull();
    expect(detectPhotoType(bytes(...ascii("GIF89a")))).toBeNull();
    expect(detectPhotoType(bytes(...ascii("RIFF"), 1, 2, 3, 4, ...ascii("WAVE")))).toBeNull();
    expect(detectPhotoType(new Uint8Array([0xff, 0xd8]))).toBeNull();
  });
});

describe("UploadPhoto", () => {
  it("stores the photo under a random name with the right extension, and records it as unused", async () => {
    const storage = new MemoryPhotoStorage();
    const photos = new FakeUploadedPhotos();
    const at = new Date("2026-12-19T10:00:00Z");
    const upload = new UploadPhoto(storage, photos, () => at);
    const first = await upload.execute({ bytes: WEBP });
    const second = await upload.execute({ bytes: JPEG });
    expect(first.url).toMatch(/^https:\/\/photos\.test\/[0-9a-f-]{36}\.webp$/);
    expect(second.url).toMatch(/\.jpg$/);
    expect([...storage.saved.values()].map((p) => p.type)).toEqual(["image/webp", "image/jpeg"]);
    expect(photos.byUrl(first.url)).toMatchObject({ name: first.url.split("/").pop(), unusedSince: at });
  });

  it("refuses empty, oversized and non-photo uploads", async () => {
    const photos = new FakeUploadedPhotos();
    const upload = new UploadPhoto(new MemoryPhotoStorage(), photos);
    await expect(upload.execute({ bytes: new Uint8Array() })).rejects.toThrow(/Choose a photo/);
    const huge = new Uint8Array(PHOTO_MAX_BYTES + 1);
    huge.set(JPEG);
    await expect(upload.execute({ bytes: huge })).rejects.toThrow(/at most 5 MB/);
    await expect(upload.execute({ bytes: bytes(...ascii("%PDF-1.7")) })).rejects.toThrow(ValidationError);
    expect(photos.rows.size).toBe(0);
  });
});
