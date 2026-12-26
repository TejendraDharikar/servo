import type { Request, Response, NextFunction } from "express";
import type { CreateBookingUseCase } from "../../application/use-cases/bookings/create-booking.use-case.js";
import type { ListMyBookingsUseCase } from "../../application/use-cases/bookings/list-my-bookings.use-case.js";
import type { GetBookingUseCase } from "../../application/use-cases/bookings/get-booking.use-case.js";
import type { PerformBookingActionUseCase } from "../../application/use-cases/bookings/perform-booking-action.use-case.js";
import type { DisputeNoShowUseCase } from "../../application/use-cases/bookings/dispute-no-show.use-case.js";
import type { StopRepeatingUseCase } from "../../application/use-cases/bookings/repeat-bookings.use-cases.js";
import type {
  ChangeBookingTimeUseCase,
  DecideTimeChangeUseCase,
  GetBookingAvailabilityUseCase,
} from "../../application/use-cases/bookings/change-booking-time.use-cases.js";
import type { CreateReviewUseCase } from "../../application/use-cases/reviews/create-review.use-case.js";
import type {
  DeleteReview,
  EditReview,
  RemoveReviewReply,
  ReplyToReview,
} from "../../application/use-cases/reviews/change-review.use-cases.js";
import { UnauthorizedError } from "../../domain/errors/unauthorized.error.js";
import {
  changeBookingTimeSchema,
  createBookingSchema,
  createReviewSchema,
  decideTimeChangeSchema,
  disputeNoShowSchema,
  listBookingsQuerySchema,
  reviewReplySchema,
  updateBookingSchema,
} from "../validators/booking.validators.js";
import { serviceAvailabilityQuerySchema } from "../validators/availability.validators.js";
import { sendSuccess } from "../responses/api-response.helper.js";

interface BookingControllerDependencies {
  createBooking: CreateBookingUseCase;
  listMyBookings: ListMyBookingsUseCase;
  getBooking: GetBookingUseCase;
  performBookingAction: PerformBookingActionUseCase;
  disputeNoShow: DisputeNoShowUseCase;
  stopRepeating: StopRepeatingUseCase;
  getBookingAvailability: GetBookingAvailabilityUseCase;
  changeBookingTime: ChangeBookingTimeUseCase;
  decideTimeChange: DecideTimeChangeUseCase;
  createReview: CreateReviewUseCase;
  editReview: EditReview;
  deleteReview: DeleteReview;
  replyToReview: ReplyToReview;
  removeReviewReply: RemoveReviewReply;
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
  "no-show": "No-show reported.",
} as const;

const TIME_CHANGE_MESSAGES = {
  accept: "New time accepted.",
  decline: "New time declined.",
  withdraw: "Request for a new time withdrawn.",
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
      const { action, reason } = updateBookingSchema.parse(req.body);
      const data = await this.deps.performBookingAction.execute({
        userId: requireAuth(req).sub,
        bookingId: String(req.params.id),
        action,
        reason,
      });
      sendSuccess(res, { message: SUCCESS_MESSAGES[action], data });
    } catch (error) {
      next(error);
    }
  };

  disputeNoShow = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { note } = disputeNoShowSchema.parse(req.body);
      const data = await this.deps.disputeNoShow.execute({
        userId: requireAuth(req).sub,
        bookingId: String(req.params.id),
        note,
      });
      sendSuccess(res, { message: "Dispute sent.", data });
    } catch (error) {
      next(error);
    }
  };

  stopRepeating = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.deps.stopRepeating.execute({ userId: requireAuth(req).sub, bookingId: String(req.params.id) });
      sendSuccess(res, { message: "It won't repeat any more.", data });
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

  editReview = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = createReviewSchema.parse(req.body);
      const data = await this.deps.editReview.execute({
        userId: requireAuth(req).sub,
        bookingId: String(req.params.id),
        ...input,
      });
      sendSuccess(res, { message: "Review updated.", data });
    } catch (error) {
      next(error);
    }
  };

  deleteReview = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.deps.deleteReview.execute({ userId: requireAuth(req).sub, bookingId: String(req.params.id) });
      sendSuccess(res, { message: "Review deleted.", data });
    } catch (error) {
      next(error);
    }
  };

  replyToReview = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { reply } = reviewReplySchema.parse(req.body);
      const data = await this.deps.replyToReview.execute({
        userId: requireAuth(req).sub,
        bookingId: String(req.params.id),
        reply,
      });
      sendSuccess(res, { message: "Reply posted.", data });
    } catch (error) {
      next(error);
    }
  };

  /** Start times the booking can move to on one day. */
  availability = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { date } = serviceAvailabilityQuerySchema.parse(req.query);
      res.setHeader("Cache-Control", "no-store");
      const data = await this.deps.getBookingAvailability.execute({
        userId: requireAuth(req).sub,
        bookingId: String(req.params.id),
        date,
      });
      sendSuccess(res, { data });
    } catch (error) {
      next(error);
    }
  };

  changeTime = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { scheduledAt } = changeBookingTimeSchema.parse(req.body);
      const data = await this.deps.changeBookingTime.execute({
        userId: requireAuth(req).sub,
        bookingId: String(req.params.id),
        scheduledAt,
      });
      sendSuccess(res, { message: data.timeChange ? "New time asked for." : "Time changed.", data });
    } catch (error) {
      next(error);
    }
  };

  decideTimeChange = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { action } = decideTimeChangeSchema.parse(req.body);
      const data = await this.deps.decideTimeChange.execute({
        userId: requireAuth(req).sub,
        bookingId: String(req.params.id),
        action,
      });
      sendSuccess(res, { message: TIME_CHANGE_MESSAGES[action], data });
    } catch (error) {
      next(error);
    }
  };

  removeReviewReply = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.deps.removeReviewReply.execute({
        userId: requireAuth(req).sub,
        bookingId: String(req.params.id),
      });
      sendSuccess(res, { message: "Reply removed.", data });
    } catch (error) {
      next(error);
    }
  };
}
