import type { Request, Response, NextFunction, RequestHandler } from "express";
import type {
  CreateListing,
  DeleteListing,
  GetMyHostProfile,
  GetMyListing,
  ListMyListings,
  UpdateListing,
  UpsertMyHostProfile,
} from "../../application/use-cases/rentals/hosting.use-cases.js";
import type { GetListing, ListRoomReviews, ReportListing, SearchListings } from "../../application/use-cases/rentals/rooms.use-cases.js";
import type {
  GetRental,
  ListMyRentals,
  PerformRentalAction,
  RequestStay,
  ReviewStay,
} from "../../application/use-cases/rentals/rentals.use-cases.js";
import { UnauthorizedError } from "../../domain/errors/unauthorized.error.js";
import { sendSuccess } from "../responses/api-response.helper.js";
import { createReviewSchema } from "../validators/booking.validators.js";
import { listProviderReviewsQuerySchema } from "../validators/catalog.validators.js";
import {
  createListingSchema,
  createRentalSchema,
  listRentalsQuerySchema,
  reportListingSchema,
  searchListingsQuerySchema,
  updateListingSchema,
  updateRentalSchema,
  upsertHostProfileSchema,
} from "../validators/rental.validators.js";

export interface RentalControllerDependencies {
  getMyHostProfile: GetMyHostProfile;
  upsertMyHostProfile: UpsertMyHostProfile;
  listMyListings: ListMyListings;
  getMyListing: GetMyListing;
  createListing: CreateListing;
  updateListing: UpdateListing;
  deleteListing: DeleteListing;
  searchListings: SearchListings;
  getListing: GetListing;
  requestStay: RequestStay;
  listMyRentals: ListMyRentals;
  getRental: GetRental;
  performRentalAction: PerformRentalAction;
  reviewStay: ReviewStay;
  listRoomReviews: ListRoomReviews;
  reportListing: ReportListing;
}

function userId(req: Request): string {
  if (!req.auth) throw new UnauthorizedError();
  return req.auth.sub;
}

/** Wraps a handler so thrown errors reach the error middleware. */
const handle =
  (fn: (req: Request, res: Response) => Promise<void>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next);
  };

const RENTAL_MESSAGES = {
  accept: "Request accepted. The renter can now see the address and your phone number.",
  decline: "Request declined.",
  start: "Stay started.",
  end: "Stay ended.",
  cancel: "Stay cancelled.",
} as const;

export class RentalController {
  constructor(private readonly deps: RentalControllerDependencies) {}

  // ----- Hosting (the signed-in user's own profile and rooms) -----

  getHostProfile = handle(async (req, res) => {
    sendSuccess(res, { data: await this.deps.getMyHostProfile.execute({ userId: userId(req) }) });
  });

  upsertHostProfile = handle(async (req, res) => {
    const input = upsertHostProfileSchema.parse(req.body);
    const data = await this.deps.upsertMyHostProfile.execute({ userId: userId(req), ...input });
    sendSuccess(res, { message: "Host profile saved.", data });
  });

  listMyListings = handle(async (req, res) => {
    sendSuccess(res, { data: await this.deps.listMyListings.execute({ userId: userId(req) }) });
  });

  getMyListing = handle(async (req, res) => {
    const data = await this.deps.getMyListing.execute({ userId: userId(req), listingId: String(req.params.id) });
    sendSuccess(res, { data });
  });

  createListing = handle(async (req, res) => {
    const input = createListingSchema.parse(req.body);
    const data = await this.deps.createListing.execute({ userId: userId(req), ...input });
    sendSuccess(res, { statusCode: 201, message: "Room listed.", data });
  });

  updateListing = handle(async (req, res) => {
    const changes = updateListingSchema.parse(req.body);
    const data = await this.deps.updateListing.execute({
      userId: userId(req),
      listingId: String(req.params.id),
      changes,
    });
    sendSuccess(res, { message: "Room updated.", data });
  });

  deleteListing = handle(async (req, res) => {
    await this.deps.deleteListing.execute({ userId: userId(req), listingId: String(req.params.id) });
    sendSuccess(res, { message: "Room deleted." });
  });

  // ----- Public rooms -----

  searchListings = handle(async (req, res) => {
    sendSuccess(res, { data: await this.deps.searchListings.execute(searchListingsQuerySchema.parse(req.query)) });
  });

  getListing = handle(async (req, res) => {
    const data = await this.deps.getListing.execute({ listingId: String(req.params.id), userId: req.auth?.sub });
    sendSuccess(res, { data });
  });

  listRoomReviews = handle(async (req, res) => {
    const { page, limit } = listProviderReviewsQuerySchema.parse(req.query);
    const data = await this.deps.listRoomReviews.execute({ listingId: String(req.params.id), page, limit });
    sendSuccess(res, { data });
  });

  reportListing = handle(async (req, res) => {
    const input = reportListingSchema.parse(req.body);
    const listingId = String(req.params.id);
    const result = await this.deps.reportListing.execute({ userId: userId(req), listingId, ...input });
    if (result.needsAttention) {
      // The admin queue ranks these first; the log line lets an alert fire without anyone watching it.
      req.log.warn({ listingId, openReports: result.openReports }, "Room has several open reports");
    }
    sendSuccess(res, { statusCode: 201, message: "Thanks for telling us. We'll review this room.", data: { reported: true } });
  });

  // ----- Stays -----

  requestStay = handle(async (req, res) => {
    const input = createRentalSchema.parse(req.body);
    const data = await this.deps.requestStay.execute({ userId: userId(req), ...input });
    sendSuccess(res, { statusCode: 201, message: "Request sent.", data });
  });

  listMyRentals = handle(async (req, res) => {
    const filters = listRentalsQuerySchema.parse(req.query);
    sendSuccess(res, { data: await this.deps.listMyRentals.execute({ userId: userId(req), ...filters }) });
  });

  getRental = handle(async (req, res) => {
    const data = await this.deps.getRental.execute({ userId: userId(req), rentalId: String(req.params.id) });
    sendSuccess(res, { data });
  });

  updateRental = handle(async (req, res) => {
    const { action } = updateRentalSchema.parse(req.body);
    const data = await this.deps.performRentalAction.execute({
      userId: userId(req),
      rentalId: String(req.params.id),
      action,
    });
    sendSuccess(res, { message: RENTAL_MESSAGES[action], data });
  });

  reviewStay = handle(async (req, res) => {
    const input = createReviewSchema.parse(req.body);
    const data = await this.deps.reviewStay.execute({ userId: userId(req), rentalId: String(req.params.id), ...input });
    const message = data.theirReview
      ? "Thanks for your review. You can now both see each other's."
      : "Thanks for your review. It stays hidden until the other side reviews too, or the review window closes.";
    sendSuccess(res, { statusCode: 201, message, data });
  });
}
