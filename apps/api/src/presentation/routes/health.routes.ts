import { Router } from "express";
import type { HealthController } from "../controllers/health.controller.js";

export function createHealthRoutes(controller: HealthController): Router {
  const router = Router();

  router.get("/", controller.getHealth);
  router.get("/db", controller.getDatabaseHealth);

  return router;
}
