import { Router, type RequestHandler } from "express";
import type { AuthController } from "../controllers/auth.controller.js";
import type { RateLimiters } from "../middleware/rate-limit.middleware.js";

export function createAuthRoutes(
  controller: AuthController,
  requireAuth: RequestHandler,
  limits: Pick<RateLimiters, "login" | "register" | "passwordReset">,
): Router {
  const router = Router();

  router.post("/register", limits.register, controller.register);
  router.post("/login", limits.login, controller.login);
  router.post("/logout", controller.logout);
  router.get("/me", requireAuth, controller.me);
  router.patch("/me", requireAuth, controller.updateMe);
  // Both check the current password, so they share the failed sign-in limit.
  router.post("/password", requireAuth, limits.login, controller.changePassword);
  router.delete("/me", requireAuth, limits.login, controller.deleteMe);
  router.post("/password/forgot", limits.passwordReset, controller.forgotPassword);
  router.post("/password/reset", limits.passwordReset, controller.resetPassword);

  return router;
}
