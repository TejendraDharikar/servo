import { describe, expect, it } from "vitest";
import { SweepPhotos } from "../../src/application/use-cases/photos/sweep-photos.use-case.js";
import { UploadPhoto } from "../../src/application/use-cases/photos/upload-photo.use-case.js";
import { MemoryPhotoStorage } from "../../src/infrastructure/photos/memory-photo-storage.js";
import { FakeUploadedPhotos } from "./fake-uploaded-photos.js";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const HOUR = 60 * 60 * 1000;

function setup() {
  let now = new Date("2026-12-19T10:00:00Z");
  const clock = () => now;
  const storage = new MemoryPhotoStorage();
  const photos = new FakeUploadedPhotos();
  const errors: string[] = [];
  const sweep = new SweepPhotos(storage, photos, clock, (_error, photo) => errors.push(photo.name));
  const upload = async () => (await new UploadPhoto(storage, photos, clock).execute({ bytes: PNG })).url;
  const stored = (url: string) => storage.saved.has(url.split("/").pop()!);
  const later = (hours: number) => {
    now = new Date(now.getTime() + hours * HOUR);
  };
  return { storage, photos, sweep, upload, stored, later, errors };
}

describe("SweepPhotos", () => {
  it("deletes an upload nobody saved once it's a day old, not before", async () => {
    const { sweep, upload, stored, later } = setup();
    const url = await upload();
    later(23);
    expect(await sweep.execute()).toEqual({ adopted: 0, removed: 0, failed: 0 });
    expect(stored(url)).toBe(true);
    later(2);
    expect(await sweep.execute()).toEqual({ adopted: 0, removed: 1, failed: 0 });
    expect(stored(url)).toBe(false);
  });

  it("keeps photos in use, and gives a replaced one a day from when it stopped being used", async () => {
    const { photos, sweep, upload, stored, later } = setup();
    const url = await upload();
    photos.inUse.add(url);
    later(72);
    await sweep.execute();
    expect(stored(url)).toBe(true);
    expect(photos.byUrl(url)?.unusedSince).toBeNull();

    photos.inUse.delete(url); // replaced by another photo
    await sweep.execute();
    later(23);
    await sweep.execute();
    expect(stored(url)).toBe(true);
    later(2);
    await sweep.execute();
    expect(stored(url)).toBe(false);
  });

  it("forgets the unused mark when a photo is used again in time", async () => {
    const { photos, sweep, upload, stored, later } = setup();
    const url = await upload();
    later(20);
    photos.inUse.add(url);
    later(10);
    await sweep.execute();
    expect(stored(url)).toBe(true);
    expect(photos.byUrl(url)?.unusedSince).toBeNull();
  });

  it("adopts this storage's photos from before uploads were recorded, and leaves other sites' pictures alone", async () => {
    const { storage, photos, sweep, stored, later } = setup();
    const old = await storage.save("0b7c1c1e-1111-4222-8333-944444444444.webp", PNG, "image/webp");
    photos.inUse.add(old);
    photos.inUse.add("https://images.unsplash.com/photo-123?w=800");
    expect(await sweep.execute()).toMatchObject({ adopted: 1 });
    expect(photos.rows.size).toBe(1);

    photos.inUse.delete(old);
    await sweep.execute();
    later(25);
    expect(await sweep.execute()).toMatchObject({ adopted: 0, removed: 1 });
    expect(stored(old)).toBe(false);
  });

  it("keeps a photo storage can't delete and tries again a day later", async () => {
    const { storage, photos, sweep, upload, stored, later, errors } = setup();
    const url = await upload();
    const name = url.split("/").pop()!;
    storage.failToRemove.add(name);
    later(25);
    expect(await sweep.execute()).toMatchObject({ removed: 0, failed: 1 });
    expect(errors).toEqual([name]);
    expect(photos.byUrl(url)).toBeDefined();

    storage.failToRemove.clear();
    later(1);
    expect(await sweep.execute()).toMatchObject({ removed: 0, failed: 0 });
    later(24);
    expect(await sweep.execute()).toMatchObject({ removed: 1 });
    expect(stored(url)).toBe(false);
  });
});
