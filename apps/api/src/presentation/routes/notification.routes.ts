import { Router, type RequestHandler } from "express";
import type { NotificationController } from "../controllers/notification.controller.js";

interface NotificationRoutesDependencies {
  controller: NotificationController;
  requireAuth: RequestHandler;
}

/**
 * /api/notifications: the signed-in person's bell. GET / (newest first, paged, with the unread
 * count), GET /unread-count for the header, POST /read with `{ ids }` or `{ all: true }`.
 */
export function createNotificationRoutes({ controller, requireAuth }: NotificationRoutesDependencies): Router {
  const router = Router();
  router.use(requireAuth);
  router.get("/", controller.list);
  router.get("/unread-count", controller.unreadCount);
  router.post("/read", controller.markRead);
  return router;
}
