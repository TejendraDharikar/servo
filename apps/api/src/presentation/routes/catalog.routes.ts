import { Router, type RequestHandler } from "express";
import type { CatalogController } from "../controllers/catalog.controller.js";
import type { ProviderWorkspaceController } from "../controllers/provider-workspace.controller.js";

interface CatalogRoutesDependencies {
  catalog: CatalogController;
  workspace: ProviderWorkspaceController;
  /** requireAuth followed by requireRole(PROVIDER) */
  providerOnly: RequestHandler[];
}

export function createCategoryRoutes({ catalog }: CatalogRoutesDependencies): Router {
  const router = Router();
  router.get("/", catalog.listCategories);
  return router;
}

/** /api/sitemap: public pro profiles and rooms, for the web app's sitemap.xml. */
export function createSitemapRoutes({ catalog }: CatalogRoutesDependencies): Router {
  const router = Router();
  router.get("/", catalog.getSitemap);
  return router;
}

/** /api/highlights: real numbers and recent reviews for the home page. */
export function createHighlightsRoutes({ catalog }: CatalogRoutesDependencies): Router {
  const router = Router();
  router.get("/", catalog.getHighlights);
  return router;
}

export function createServiceRoutes({ catalog, workspace, providerOnly }: CatalogRoutesDependencies): Router {
  const router = Router();

  router.get("/", catalog.listServices);
  router.get("/:id", catalog.getService);
  router.get("/:id/availability", catalog.getServiceAvailability);

  router.post("/", ...providerOnly, workspace.createService);
  router.patch("/:id", ...providerOnly, workspace.updateService);
  router.delete("/:id", ...providerOnly, workspace.deleteService);

  return router;
}

export function createProviderRoutes({ catalog, workspace, providerOnly }: CatalogRoutesDependencies): Router {
  const router = Router();

  router.get("/", catalog.listProviders);

  // Registered before "/:id" so "me" isn't treated as an id.
  router.get("/me", ...providerOnly, workspace.getMyProfile);
  router.patch("/me", ...providerOnly, workspace.updateMyProfile);
  router.get("/me/availability", ...providerOnly, workspace.getMyAvailability);
  router.put("/me/availability/hours", ...providerOnly, workspace.setWorkingHours);
  router.post("/me/availability/time-off", ...providerOnly, workspace.addTimeOff);
  router.delete("/me/availability/time-off/:id", ...providerOnly, workspace.removeTimeOff);

  router.get("/:id", catalog.getProvider);
  router.get("/:id/reviews", catalog.listProviderReviews);

  return router;
}
