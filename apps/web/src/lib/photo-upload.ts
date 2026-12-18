import type { UploadedPhotoDto } from "@servo/contracts";
import { apiFetch } from "./api-client";

/** Longest side after resizing: sharp on any screen, a few hundred KB at most. */
const MAX_SIDE = 1600;
const QUALITY = 0.85;
/** Phones take big photos; refuse only what's clearly not a photo to resize. */
const MAX_INPUT_BYTES = 30 * 1024 * 1024;

function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, QUALITY));
}

/**
 * Re-draws the photo at most MAX_SIDE pixels wide or tall, as WebP (JPEG where a browser
 * can't write WebP). Redrawing also drops the file's metadata, such as where it was taken.
 */
export async function preparePhoto(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Choose a photo (JPEG, PNG or WebP).");
  if (file.size > MAX_INPUT_BYTES) throw new Error("That file is too big. Choose a photo under 30 MB.");

  let bitmap: ImageBitmap;
  try {
    // "from-image" turns phone photos the right way up.
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("Couldn't read that photo. Try a JPEG or PNG.");
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Your browser couldn't prepare the photo.");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const webp = await toBlob(canvas, "image/webp");
  // Browsers that can't write WebP hand back a PNG instead, which would be large.
  if (webp?.type === "image/webp") return webp;
  const jpeg = await toBlob(canvas, "image/jpeg");
  if (!jpeg) throw new Error("Your browser couldn't prepare the photo.");
  return jpeg;
}

/** Resizes and uploads a photo; resolves to its address, ready to save on a form. */
export async function uploadPhoto(file: File): Promise<string> {
  const photo = await preparePhoto(file);
  const { url } = await apiFetch<UploadedPhotoDto>("/uploads/photos", {
    method: "POST",
    body: photo,
    headers: { "Content-Type": photo.type },
  });
  return url;
}
