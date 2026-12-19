import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Express } from "express";
import { buildApp, createCategory, request, resetDatabase, signUp } from "./helpers.js";
import { MemoryPhotoStorage } from "../../src/infrastructure/photos/memory-photo-storage.js";
import { LocalPhotoStorage } from "../../src/infrastructure/photos/local-photo-storage.js";
import { PrismaUploadedPhotoRepository } from "../../src/infrastructure/repositories/prisma-uploaded-photo.repository.js";
import { SweepPhotos } from "../../src/application/use-cases/photos/sweep-photos.use-case.js";
import type { PhotoStorage } from "../../src/application/ports/photo-storage.port.js";

const HOUR = 60 * 60 * 1000;
/** Sweeps as if `hours` had passed since now. */
const sweepAfter = (storage: PhotoStorage, hours: number) =>
  new SweepPhotos(storage, new PrismaUploadedPhotoRepository(), () => new Date(Date.now() + hours * HOUR)).execute();

// The smallest valid PNG: one transparent pixel.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

const upload = (app: Express, cookie: string | null, body: Buffer, type = "image/png") => {
  const req = request(app).post("/api/uploads/photos").set("Content-Type", type);
  if (cookie) req.set("Cookie", cookie);
  return req.send(body);
};

beforeEach(resetDatabase);

describe("photo uploads", () => {
  const storage = new MemoryPhotoStorage();
  const app = buildApp({ overrides: { photoStorage: storage } });

  it("stores a photo for a signed-in user, who can then use it", async () => {
    const pro = await signUp(app, "PROVIDER");
    const res = await upload(app, pro.cookie, PNG);
    expect(res.status).toBe(201);
    expect(res.body.data.url).toMatch(/^https:\/\/photos\.test\/[0-9a-f-]{36}\.png$/);
    const name = res.body.data.url.split("/").pop();
    expect(storage.saved.get(name)?.bytes).toEqual(new Uint8Array(PNG));

    const profile = await request(app).patch("/api/providers/me").set("Cookie", pro.cookie).send({ avatarUrl: res.body.data.url });
    expect(profile.status).toBe(200);
    expect(profile.body.data.avatarUrl).toBe(res.body.data.url);
  });

  it("judges the file by its bytes, not the type it claims", async () => {
    const customer = await signUp(app, "CUSTOMER");
    const svg = Buffer.from("<svg xmlns='http://www.w3.org/2000/svg' onload='alert(1)'/>");
    const res = await upload(app, customer.cookie, svg, "image/png");
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/JPEG, PNG or WebP/);
    // A real PNG labelled as something else is still a PNG.
    expect((await upload(app, customer.cookie, PNG, "application/octet-stream")).status).toBe(201);
  });

  it("refuses strangers, empty bodies and photos over 5 MB", async () => {
    expect((await upload(app, null, PNG)).status).toBe(401);
    const customer = await signUp(app, "CUSTOMER");
    expect((await upload(app, customer.cookie, Buffer.alloc(0))).status).toBe(400);
    const huge = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]);
    expect((await upload(app, customer.cookie, huge)).status).toBe(413);
  });
});

describe("photos kept on this machine", () => {
  let directory: string;
  let app: Express;

  beforeAll(async () => {
    directory = await mkdtemp(path.join(tmpdir(), "servo-photos-"));
    app = buildApp({
      overrides: {
        photoStorage: new LocalPhotoStorage(directory, "http://api.test/api/photos"),
        photoDirectory: directory,
      },
    });
  });
  afterAll(() => rm(directory, { recursive: true, force: true }));

  it("are served at /api/photos for other sites to show, and cached for good", async () => {
    const customer = await signUp(app, "CUSTOMER");
    const res = await upload(app, customer.cookie, PNG);
    expect(res.status).toBe(201);
    const name = res.body.data.url.replace("http://api.test/api/photos/", "");
    expect(await readdir(directory)).toEqual([name]);

    const photo = await request(app).get(`/api/photos/${name}`);
    expect(photo.status).toBe(200);
    expect(photo.headers["content-type"]).toBe("image/png");
    expect(photo.headers["cross-origin-resource-policy"]).toBe("cross-origin");
    expect(photo.headers["cache-control"]).toContain("immutable");
    expect(photo.headers["x-content-type-options"]).toBe("nosniff");

    expect((await request(app).get("/api/photos/missing.png")).status).toBe(404);
    expect((await request(app).get("/api/photos/..%2F..%2Fetc%2Fpasswd")).status).toBe(404);
  });

  it("deletes the file of a photo nobody used", async () => {
    const customer = await signUp(app, "CUSTOMER");
    const name = (await upload(app, customer.cookie, PNG)).body.data.url.replace("http://api.test/api/photos/", "");
    expect(await readdir(directory)).toContain(name);
    const local = new LocalPhotoStorage(directory, "http://api.test/api/photos");
    expect(await sweepAfter(local, 25)).toMatchObject({ removed: 1 });
    expect(await readdir(directory)).not.toContain(name);
    expect((await request(app).get(`/api/photos/${name}`)).status).toBe(404);
  });
});

describe("unused photos", () => {
  const storage = new MemoryPhotoStorage();
  const app = buildApp({ overrides: { photoStorage: storage } });
  const stored = (url: string) => storage.saved.has(url.split("/").pop()!);
  const uploadUrl = async (cookie: string) => (await upload(app, cookie, PNG)).body.data.url as string;

  it("go a day after they were last used; photos on a profile, service or room stay", async () => {
    const category = await createCategory();
    const pro = await signUp(app, "PROVIDER");
    const host = await signUp(app, "CUSTOMER");
    const [avatar, servicePhoto, roomPhoto, roomExtra, neverUsed, savedLate] = [
      await uploadUrl(pro.cookie),
      await uploadUrl(host.cookie),
      await uploadUrl(pro.cookie),
      await uploadUrl(host.cookie),
      await uploadUrl(pro.cookie),
      await uploadUrl(host.cookie),
    ];
    await request(app).patch("/api/providers/me").set("Cookie", pro.cookie).send({ avatarUrl: avatar }).expect(200);
    const service = await request(app)
      .post("/api/services")
      .set("Cookie", pro.cookie)
      .send({ name: "Window washing", categoryId: category.id, price: 40, imageUrl: servicePhoto });
    expect(service.status).toBe(201);
    await request(app)
      .put("/api/hosting/profile")
      .set("Cookie", host.cookie)
      .send({ about: "I work from home and keep a quiet, tidy flat.", phone: "+1 555 0100" })
      .expect(200);
    const room = await request(app).post("/api/hosting/listings").set("Cookie", host.cookie).send({
      title: "Bright room by the park",
      description: "A sunny double room with a desk, five minutes from the station.",
      area: "Riverside",
      address: "14 Linden Court, Flat 2",
      roomType: "PRIVATE_ROOM",
      stayType: "NIGHTLY",
      price: 45,
      availableFrom: new Date().toISOString().slice(0, 10),
      minStay: 2,
      furnished: true,
      photos: [roomPhoto, roomExtra],
    });
    expect(room.status, JSON.stringify(room.body)).toBe(201);

    expect(await sweepAfter(storage, 23)).toEqual({ adopted: 0, removed: 0, failed: 0 });
    // Saved just before the sweep that would have taken it, replacing the room's first photo.
    await request(app)
      .patch(`/api/hosting/listings/${room.body.data.id}`)
      .set("Cookie", host.cookie)
      .send({ photos: [savedLate, roomExtra] })
      .expect(200);
    expect(await sweepAfter(storage, 25)).toMatchObject({ removed: 1 });
    expect([avatar, servicePhoto, neverUsed, savedLate, roomExtra].map(stored)).toEqual([true, true, false, true, true]);
    // The room's first photo was found unused by that sweep (25 hours in): it gets a day from then.
    expect(stored(roomPhoto)).toBe(true);
    expect(await sweepAfter(storage, 47)).toMatchObject({ removed: 0 });
    expect(await sweepAfter(storage, 50)).toMatchObject({ removed: 1 });
    expect(stored(roomPhoto)).toBe(false);

    // A deleted service leaves its photo behind; a new avatar leaves the old one.
    await request(app).delete(`/api/services/${service.body.data.id}`).set("Cookie", pro.cookie).expect(200);
    const newAvatar = await uploadUrl(pro.cookie);
    await request(app).patch("/api/providers/me").set("Cookie", pro.cookie).send({ avatarUrl: newAvatar }).expect(200);
    await sweepAfter(storage, 51);
    expect(await sweepAfter(storage, 76)).toMatchObject({ removed: 2 });
    expect([servicePhoto, avatar, newAvatar].map(stored)).toEqual([false, false, true]);
  });

  it("adopt photos from before uploads were recorded, and never touch other sites' pictures", async () => {
    const pro = await signUp(app, "PROVIDER");
    const old = await storage.save("0b7c1c1e-1111-4222-8333-944444444444.png", new Uint8Array(PNG), "image/png");
    await request(app).patch("/api/providers/me").set("Cookie", pro.cookie).send({ avatarUrl: old }).expect(200);
    expect(await sweepAfter(storage, 0)).toMatchObject({ adopted: 1 });
    expect(await sweepAfter(storage, 1)).toMatchObject({ adopted: 0 });

    await request(app)
      .patch("/api/providers/me")
      .set("Cookie", pro.cookie)
      .send({ avatarUrl: "https://images.unsplash.com/photo-1?w=400" })
      .expect(200);
    await sweepAfter(storage, 2);
    expect(await sweepAfter(storage, 27)).toMatchObject({ adopted: 0, removed: 1 });
    expect(stored(old)).toBe(false);
  });
});
