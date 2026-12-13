import type { Request, Response, NextFunction } from "express";
import type { CreateBookingUseCase } from "../../application/use-cases/bookings/create-booking.use-case.js";
import type { ListMyBookingsUseCase } from "../../application/use-cases/bookings/list-my-bookings.use-case.js";
import type { GetBookingUseCase } from "../../application/use-cases/bookings/get-booking.use-case.js";
import type { PerformBookingActionUseCase } from "../../application/use-cases/bookings/perform-booking-action.use-case.js";
import type { CreateReviewUseCase } from "../../application/use-cases/reviews/create-review.use-case.js";
import { UnauthorizedError } from "../../domain/errors/unauthorized.error.js";
import {
  createBookingSchema,
  createReviewSchema,
  listBookingsQuerySchema,
  updateBookingSchema,
} from "../validators/booking.validators.js";
import { sendSuccess } from "../responses/api-response.helper.js";

interface BookingControllerDependencies {
  createBooking: CreateBookingUseCase;
  listMyBookings: ListMyBookingsUseCase;
  getBooking: GetBookingUseCase;
  performBookingAction: PerformBookingActionUseCase;
  createReview: CreateReviewUseCase;
}

function requireAuth(req: Request) {
  if (!req.auth) throw new UnauthorizedError();
  return req.auth;
}

const SUCCESS_MESSAGES = {
  accept: "Booking accepted.",
  reject: "Booking declined.",
  start: "Job started.",
  complete: "Job marked as completed.",
  cancel: "Booking cancelled.",
} as const;

export class BookingController {
  constructor(private readonly deps: BookingControllerDependencies) {}

  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = createBookingSchema.parse(req.body);
      const data = await this.deps.createBooking.execute({ userId: requireAuth(req).sub, ...input });
      sendSuccess(res, { statusCode: 201, message: "Booking requested.", data });
    } catch (error) {
      next(error);
    }
  };

  list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const auth = requireAuth(req);
      const filters = listBookingsQuerySchema.parse(req.query);
      const data = await this.deps.listMyBookings.execute({ userId: auth.sub, role: auth.role, ...filters });
      sendSuccess(res, { data });
    } catch (error) {
      next(error);
    }
  };

  get = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.deps.getBooking.execute({
        userId: requireAuth(req).sub,
        bookingId: String(req.params.id),
      });
      sendSuccess(res, { data });
    } catch (error) {
      next(error);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { action } = updateBookingSchema.parse(req.body);
      const data = await this.deps.performBookingAction.execute({
        userId: requireAuth(req).sub,
        bookingId: String(req.params.id),
        action,
      });
      sendSuccess(res, { message: SUCCESS_MESSAGES[action], data });
    } catch (error) {
      next(error);
    }
  };

  review = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = createReviewSchema.parse(req.body);
      const data = await this.deps.createReview.execute({
        userId: requireAuth(req).sub,
        bookingId: String(req.params.id),
        ...input,
      });
      sendSuccess(res, { statusCode: 201, message: "Thanks for your review.", data });
    } catch (error) {
      next(error);
    }
  };
}
