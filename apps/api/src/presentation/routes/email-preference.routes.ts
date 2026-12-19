import { Router, type RequestHandler } from "express";
import type { EmailPreferenceController } from "../controllers/email-preference.controller.js";

interface EmailPreferenceRoutesDependencies {
  controller: EmailPreferenceController;
  requireAuth: RequestHandler;
}

/**
 * /api/email-preferences: the signed-in person's choices (GET, PUT), and the emailed
 * unsubscribe links (/unsubscribe?token=...: GET to read, POST to unsubscribe), which work
 * without signing in because the token is signed.
 */
export function createEmailPreferenceRoutes({ controller, requireAuth }: EmailPreferenceRoutesDependencies): Router {
  const router = Router();
  router.get("/", requireAuth, controller.get);
  router.put("/", requireAuth, controller.update);
  router.get("/unsubscribe", controller.readLink);
  router.post("/unsubscribe", controller.unsubscribe);
  return router;
}
