import { Router, type RequestHandler } from "express";
import type { AuthController } from "../controllers/auth.controller.js";

export function createAuthRoutes(controller: AuthController, requireAuth: RequestHandler): Router {
  const router = Router();

  router.post("/register", controller.register);
  router.post("/login", controller.login);
  router.post("/logout", controller.logout);
  router.get("/me", requireAuth, controller.me);

  return router;
}
