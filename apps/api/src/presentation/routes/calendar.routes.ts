import { Router, type RequestHandler } from "express";
import type { CalendarController } from "../controllers/calendar.controller.js";

interface CalendarRoutesDependencies {
  controller: CalendarController;
  requireAuth: RequestHandler;
}

/**
 * /api/calendar. GET /bookings/:id.ics and /stays/:id.ics download one accepted job or stay.
 * GET and POST /feed read and change the signed-in person's private feed link. GET
 * /feed/:token.ics is that feed, for calendar apps, with no sign-in.
 */
export function createCalendarRoutes({ controller, requireAuth }: CalendarRoutesDependencies): Router {
  const router = Router();
  router.get("/feed/:file", controller.feed);
  router.get("/feed", requireAuth, controller.feedSettings);
  router.post("/feed", requireAuth, controller.changeFeed);
  router.get("/bookings/:id.ics", requireAuth, controller.booking);
  router.get("/stays/:id.ics", requireAuth, controller.stay);
  return router;
}
