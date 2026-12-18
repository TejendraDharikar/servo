import express, { Router, type RequestHandler } from "express";
import type { PhotoController } from "../controllers/photo.controller.js";
import { PHOTO_MAX_BYTES } from "../../domain/values/photo.js";

interface PhotoRoutesDependencies {
  controller: PhotoController;
  requireAuth: RequestHandler;
  uploadRateLimit: RequestHandler;
}

/** /api/uploads: POST /photos with the image bytes as the body; returns the photo's address. */
export function createUploadRoutes({ controller, requireAuth, uploadRateLimit }: PhotoRoutesDependencies): Router {
  const router = Router();
  router.post(
    "/photos",
    requireAuth,
    uploadRateLimit,
    // Any Content-Type: the photo's real type comes from its bytes. Bigger bodies get a 413.
    express.raw({ type: () => true, limit: PHOTO_MAX_BYTES }),
    controller.upload,
  );
  return router;
}
