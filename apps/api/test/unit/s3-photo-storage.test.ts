import { afterEach, describe, expect, it, vi } from "vitest";
import { S3PhotoStorage } from "../../src/infrastructure/photos/s3-photo-storage.js";

const storage = new S3PhotoStorage({
  endpoint: "https://account.r2.cloudflarestorage.com",
  bucket: "servo-photos",
  region: "auto",
  accessKeyId: "key",
  secretAccessKey: "secret",
  publicUrl: "https://photos.example.com",
});
const NAME = "0b7c1c1e-1111-4222-8333-944444444444.webp";

afterEach(() => vi.unstubAllGlobals());

function stubFetch(status: number) {
  const calls: { url: string; method: string; signed: boolean }[] = [];
  vi.stubGlobal("fetch", async (input: Request) => {
    calls.push({ url: input.url, method: input.method, signed: input.headers.has("authorization") });
    return new Response(status === 204 ? null : "<Error/>", { status });
  });
  return calls;
}

describe("S3PhotoStorage", () => {
  it("deletes a photo with a signed DELETE, and treats a missing one as deleted", async () => {
    const calls = stubFetch(204);
    await storage.remove(NAME);
    expect(calls).toEqual([
      { url: `https://account.r2.cloudflarestorage.com/servo-photos/photos/${NAME}`, method: "DELETE", signed: true },
    ]);
    stubFetch(404);
    await storage.remove(NAME);
    stubFetch(403);
    await expect(storage.remove(NAME)).rejects.toThrow(/failed \(403\)/);
  });

  it("knows which addresses are its own photos", () => {
    expect(storage.nameOf(`https://photos.example.com/photos/${NAME}`)).toBe(NAME);
    expect(storage.nameOf(`https://photos.example.com/${NAME}`)).toBeNull();
    expect(storage.nameOf(`https://photos.example.com/photos/../${NAME}`)).toBeNull();
    expect(storage.nameOf(`https://elsewhere.example.com/photos/${NAME}`)).toBeNull();
    expect(storage.nameOf("https://photos.example.com/photos/not-a-photo.webp")).toBeNull();
  });
});
