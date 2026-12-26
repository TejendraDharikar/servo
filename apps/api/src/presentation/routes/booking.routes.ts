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
  router.post("/:id/no-show-dispute", controller.disputeNoShow);
  router.post("/:id/stop-repeating", controller.stopRepeating);
  router.get("/:id/availability", controller.availability);
  router.post("/:id/time-change", controller.changeTime);
  router.patch("/:id/time-change", controller.decideTimeChange);
  router.post("/:id/review", controller.review);
  router.patch("/:id/review", controller.editReview);
  router.delete("/:id/review", controller.deleteReview);
  router.put("/:id/review/reply", controller.replyToReview);
  router.delete("/:id/review/reply", controller.removeReviewReply);

  return router;
}
