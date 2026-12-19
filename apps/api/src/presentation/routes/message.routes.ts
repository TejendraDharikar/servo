import { Router, type RequestHandler } from "express";
import type { MessageController } from "../controllers/message.controller.js";

interface MessageRoutesDependencies {
  controller: MessageController;
  requireAuth: RequestHandler;
  /** Sending: keeps one network from flooding people. */
  sendLimit: RequestHandler;
}

/**
 * Messages on a booking (/api/bookings/:id/messages) or a stay (/api/rentals/:id/messages),
 * and unread counts (/api/messages/unread). Mounted at the API root, so each route checks
 * the sign-in itself rather than the whole router.
 */
export function createMessageRoutes({ controller, requireAuth, sendLimit }: MessageRoutesDependencies): Router {
  const router = Router();
  router.get("/bookings/:id/messages", requireAuth, controller.listBookingMessages);
  router.post("/bookings/:id/messages", requireAuth, sendLimit, controller.sendBookingMessage);
  router.get("/rentals/:id/messages", requireAuth, controller.listStayMessages);
  router.post("/rentals/:id/messages", requireAuth, sendLimit, controller.sendStayMessage);
  router.get("/messages/unread", requireAuth, controller.unread);
  return router;
}
