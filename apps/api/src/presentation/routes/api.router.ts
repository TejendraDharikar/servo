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
  messageRoutes: Router;
  emailPreferenceRoutes: Router;
  savedRoutes: Router;
  notificationRoutes: Router;
  calendarRoutes: Router;
}

export function createApiRouter(deps: ApiRouterDependencies): Router {
  const router = Router();

  router.use("/health", deps.healthRoutes);
  // Before /bookings and /rentals, whose routers check the sign-in for all their paths.
  router.use(deps.messageRoutes);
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
  router.use("/email-preferences", deps.emailPreferenceRoutes);
  router.use("/saved", deps.savedRoutes);
  router.use("/notifications", deps.notificationRoutes);
  router.use("/calendar", deps.calendarRoutes);

  return router;
}
