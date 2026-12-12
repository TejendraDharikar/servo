import { Router } from "express";

interface ApiRouterDependencies {
  healthRoutes: Router;
  authRoutes: Router;
  categoryRoutes: Router;
  serviceRoutes: Router;
  providerRoutes: Router;
}

export function createApiRouter(deps: ApiRouterDependencies): Router {
  const router = Router();

  router.use("/health", deps.healthRoutes);
  router.use("/auth", deps.authRoutes);
  router.use("/categories", deps.categoryRoutes);
  router.use("/services", deps.serviceRoutes);
  router.use("/providers", deps.providerRoutes);

  return router;
}
