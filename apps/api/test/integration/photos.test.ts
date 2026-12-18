import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Express } from "express";
import { buildApp, request, resetDatabase, signUp } from "./helpers.js";
import { MemoryPhotoStorage } from "../../src/infrastructure/photos/memory-photo-storage.js";
import { LocalPhotoStorage } from "../../src/infrastructure/photos/local-photo-storage.js";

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
});
