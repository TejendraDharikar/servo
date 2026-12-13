import { Router, type RequestHandler } from "express";
import type { AuthController } from "../controllers/auth.controller.js";
import type { RateLimiters } from "../middleware/rate-limit.middleware.js";

export function createAuthRoutes(
  controller: AuthController,
  requireAuth: RequestHandler,
  limits: Pick<RateLimiters, "login" | "register">,
): Router {
  const router = Router();

  router.post("/register", limits.register, controller.register);
  router.post("/login", limits.login, controller.login);
  router.post("/logout", controller.logout);
  router.get("/me", requireAuth, controller.me);

  return router;
}
