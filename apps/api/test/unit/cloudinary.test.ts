import { describe, expect, it } from "vitest";
import {
  CloudinaryPhotoStorage,
  cloudinarySignature,
  parseCloudinaryUrl,
} from "../../src/infrastructure/photos/cloudinary-photo-storage.js";

const credentials = { cloudName: "demo-cloud", apiKey: "123456789012345", apiSecret: "s3cr3t" };

describe("cloudinarySignature", () => {
  // The worked examples in Cloudinary's "Generating authentication signatures" docs.
  it("matches Cloudinary's published examples", () => {
    expect(cloudinarySignature({ timestamp: 1315060510 }, "abcd")).toBe("a21ad0f63beb4de2e5575204b79ab90bffb02c10");
    expect(
      cloudinarySignature(
        { timestamp: 1315060510, public_id: "sample_image", eager: "w_400,h_300,c_pad|w_260,h_200,c_crop" },
        "abcd",
      ),
    ).toBe("bfd09f95f331f558cbd1320e67aa8d488770583e");
  });
});

describe("parseCloudinaryUrl", () => {
  it("reads the key, secret and cloud name", () => {
    expect(parseCloudinaryUrl("cloudinary://123456789012345:abc-DEF_ghi@my-cloud")).toEqual({
      apiKey: "123456789012345",
      apiSecret: "abc-DEF_ghi",
      cloudName: "my-cloud",
    });
    // Copied together with the variable name, or with spaces around it.
    expect(parseCloudinaryUrl(" CLOUDINARY_URL=cloudinary://1:2@c ")).toEqual({ apiKey: "1", apiSecret: "2", cloudName: "c" });
  });

  it("refuses anything else", () => {
    for (const bad of ["", "https://1:2@c", "cloudinary://1@c", "cloudinary://1:2@", "cloudinary://<key>:<secret>@<cloud name>"]) {
      expect(parseCloudinaryUrl(bad)).toBeNull();
    }
  });
});

describe("CloudinaryPhotoStorage", () => {
  function fakeFetch(status: number, body: unknown) {
    const calls: { url: string; form: FormData }[] = [];
    const fn = (async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), form: init?.body as FormData });
      return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
    }) as typeof fetch;
    return { fn, calls };
  }

  it("sends a signed upload under servo/ and returns the https address", async () => {
    const reply = { secure_url: "https://res.cloudinary.com/demo-cloud/image/upload/v1/servo/abc.webp", public_id: "servo/abc" };
    const { fn, calls } = fakeFetch(200, reply);
    const bytes = new Uint8Array([1, 2, 3]);

    const url = await new CloudinaryPhotoStorage(credentials, fn).save("abc.webp", bytes, "image/webp");

    expect(url).toBe(reply.secure_url);
    expect(calls).toHaveLength(1);
    const { url: endpoint, form } = calls[0];
    expect(endpoint).toBe("https://api.cloudinary.com/v1_1/demo-cloud/image/upload");
    expect(form.get("api_key")).toBe(credentials.apiKey);
    expect(form.get("public_id")).toBe("servo/abc");
    const timestamp = Number(form.get("timestamp"));
    expect(Math.abs(timestamp - Date.now() / 1000)).toBeLessThan(5);
    // Signed over exactly the fields sent (not file or api_key), with the secret.
    expect(form.get("signature")).toBe(cloudinarySignature({ public_id: "servo/abc", timestamp }, credentials.apiSecret));
    expect(form.get("api_secret")).toBeNull();
    const file = form.get("file") as File;
    expect(file.type).toBe("image/webp");
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(bytes);
  });

  it("reports Cloudinary's reason when an upload is refused", async () => {
    const { fn } = fakeFetch(401, { error: { message: "Invalid Signature 0123. String to sign - 'public_id=x&timestamp=1'." } });
    await expect(new CloudinaryPhotoStorage(credentials, fn).save("x.png", new Uint8Array([1]), "image/png")).rejects.toThrow(
      /Cloudinary failed \(401\): Invalid Signature/,
    );
    const { fn: empty } = fakeFetch(200, {});
    await expect(new CloudinaryPhotoStorage(credentials, empty).save("x.png", new Uint8Array([1]), "image/png")).rejects.toThrow(
      /no photo address/,
    );
  });

  const NAME = "0b7c1c1e-1111-4222-8333-944444444444.webp";

  it("deletes a photo with a signed request that also clears the CDN's copy", async () => {
    const { fn, calls } = fakeFetch(200, { result: "ok" });
    await new CloudinaryPhotoStorage(credentials, fn).remove(NAME);
    const { url: endpoint, form } = calls[0];
    expect(endpoint).toBe("https://api.cloudinary.com/v1_1/demo-cloud/image/destroy");
    expect(form.get("public_id")).toBe("servo/0b7c1c1e-1111-4222-8333-944444444444");
    expect(form.get("invalidate")).toBe("true");
    const timestamp = Number(form.get("timestamp"));
    expect(form.get("signature")).toBe(
      cloudinarySignature({ invalidate: "true", public_id: "servo/0b7c1c1e-1111-4222-8333-944444444444", timestamp }, credentials.apiSecret),
    );
  });

  it("counts a photo that's already gone as deleted, and reports other failures", async () => {
    await new CloudinaryPhotoStorage(credentials, fakeFetch(200, { result: "not found" }).fn).remove(NAME);
    await expect(
      new CloudinaryPhotoStorage(credentials, fakeFetch(401, { error: { message: "Invalid Signature" } }).fn).remove(NAME),
    ).rejects.toThrow(/Cloudinary failed \(401\): Invalid Signature/);
  });

  it("knows which addresses are its own photos", () => {
    const storage = new CloudinaryPhotoStorage(credentials, fakeFetch(200, {}).fn);
    const base = "https://res.cloudinary.com/demo-cloud/image/upload";
    expect(storage.nameOf(`${base}/v1734567890/servo/${NAME}`)).toBe(NAME);
    expect(storage.nameOf(`${base}/servo/${NAME}`)).toBe(NAME);
    expect(storage.nameOf(`https://res.cloudinary.com/other-cloud/image/upload/v1/servo/${NAME}`)).toBeNull();
    expect(storage.nameOf(`${base}/v1/elsewhere/${NAME}`)).toBeNull();
    expect(storage.nameOf(`${base}/w_200/v1/servo/${NAME}`)).toBeNull();
    expect(storage.nameOf("https://images.unsplash.com/photo-123?w=800")).toBeNull();
  });
});
