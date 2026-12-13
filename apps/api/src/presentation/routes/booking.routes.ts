import { Router, type RequestHandler } from "express";
import type { BookingController } from "../controllers/booking.controller.js";

interface BookingRoutesDependencies {
  controller: BookingController;
  requireAuth: RequestHandler;
  /** Only customers can request bookings. */
  customerOnly: RequestHandler;
}

export function createBookingRoutes({ controller, requireAuth, customerOnly }: BookingRoutesDependencies): Router {
  const router = Router();

  router.use(requireAuth);
  router.post("/", customerOnly, controller.create);
  router.get("/", controller.list);
  router.get("/:id", controller.get);
  router.patch("/:id", controller.update);
  router.post("/:id/review", controller.review);

  return router;
}
