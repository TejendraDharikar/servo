import { Router } from "express";

interface ApiRouterDependencies {
  healthRoutes: Router;
  authRoutes: Router;
  categoryRoutes: Router;
  highlightsRoutes: Router;
  sitemapRoutes: Router;
  serviceRoutes: Router;
  providerRoutes: Router;
  bookingRoutes: Router;
  hostingRoutes: Router;
  roomRoutes: Router;
  rentalRoutes: Router;
  adminRoutes: Router;
  uploadRoutes: Router;
}

export function createApiRouter(deps: ApiRouterDependencies): Router {
  const router = Router();

  router.use("/health", deps.healthRoutes);
  router.use("/auth", deps.authRoutes);
  router.use("/categories", deps.categoryRoutes);
  router.use("/highlights", deps.highlightsRoutes);
  router.use("/sitemap", deps.sitemapRoutes);
  router.use("/services", deps.serviceRoutes);
  router.use("/providers", deps.providerRoutes);
  router.use("/bookings", deps.bookingRoutes);
  router.use("/hosting", deps.hostingRoutes);
  router.use("/rooms", deps.roomRoutes);
  router.use("/rentals", deps.rentalRoutes);
  router.use("/admin", deps.adminRoutes);
  router.use("/uploads", deps.uploadRoutes);

  return router;
}
