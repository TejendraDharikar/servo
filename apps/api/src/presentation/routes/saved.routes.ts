import { Router, type RequestHandler } from "express";
import type { SavedController } from "../controllers/saved.controller.js";

interface SavedRoutesDependencies {
  controller: SavedController;
  requireAuth: RequestHandler;
}

/**
 * /api/saved: the signed-in person's saved pros and rooms. GET / for the Saved page, GET /ids
 * for the hearts, PUT and DELETE /providers/:id and /rooms/:id to save and unsave (both safe to
 * repeat).
 */
export function createSavedRoutes({ controller, requireAuth }: SavedRoutesDependencies): Router {
  const router = Router();
  router.use(requireAuth);
  router.get("/", controller.list);
  router.get("/ids", controller.ids);
  for (const kind of ["providers", "rooms"] as const) {
    router.put(`/${kind}/:id`, controller.save(kind));
    router.delete(`/${kind}/:id`, controller.unsave(kind));
  }
  return router;
}
