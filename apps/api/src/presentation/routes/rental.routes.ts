import { Router, type RequestHandler } from "express";
import type { RentalController } from "../controllers/rental.controller.js";

interface RentalRoutesDependencies {
  controller: RentalController;
  requireAuth: RequestHandler;
  /** Reads the session if there is one, without requiring it. */
  optionalAuth: RequestHandler;
}

/** /api/hosting: the signed-in user's host profile and rooms. Any account can host. */
export function createHostingRoutes({ controller, requireAuth }: RentalRoutesDependencies): Router {
  const router = Router();
  router.use(requireAuth);
  router.get("/profile", controller.getHostProfile);
  router.put("/profile", controller.upsertHostProfile);
  router.get("/listings", controller.listMyListings);
  router.post("/listings", controller.createListing);
  router.get("/listings/:id", controller.getMyListing);
  router.patch("/listings/:id", controller.updateListing);
  router.delete("/listings/:id", controller.deleteListing);
  return router;
}

/** /api/rooms: public search and room pages; signed-in users can report a room. */
export function createRoomRoutes({ controller, optionalAuth, requireAuth }: RentalRoutesDependencies): Router {
  const router = Router();
  router.get("/", controller.searchListings);
  router.get("/:id", optionalAuth, controller.getListing);
  router.get("/:id/reviews", controller.listRoomReviews);
  router.post("/:id/report", requireAuth, controller.reportListing);
  return router;
}

/** /api/rentals: stay requests, for both the renter and the host. */
export function createRentalRoutes({ controller, requireAuth }: RentalRoutesDependencies): Router {
  const router = Router();
  router.use(requireAuth);
  router.post("/", controller.requestStay);
  router.get("/", controller.listMyRentals);
  router.get("/:id", controller.getRental);
  router.patch("/:id", controller.updateRental);
  router.post("/:id/review", controller.reviewStay);
  return router;
}
