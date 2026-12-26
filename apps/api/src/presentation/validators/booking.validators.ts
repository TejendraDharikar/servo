import { z } from "zod";
import { REVIEW_COMMENT_MAX_LENGTH, REVIEW_REPLY_MAX_LENGTH } from "../../domain/entities/review.entity.js";
import { CANCEL_REASON_MAX_LENGTH } from "../../domain/bookings/cancellation-rules.js";
import { NO_SHOW_NOTE_MAX_LENGTH } from "../../domain/bookings/no-show-rules.js";

export const createBookingSchema = z.object({
  serviceId: z.string().trim().min(1, "Service is required."),
  scheduledAt: z.iso
    .datetime({ offset: true, message: "Enter a valid date and time." })
    .transform((value) => new Date(value)),
  address: z.string().trim().min(5, "Enter the full address.").max(300),
  repeatEveryWeeks: z
    .union([z.literal(1), z.literal(2), z.literal(4)], {
      error: "Choose to repeat every week, every 2 weeks or every 4 weeks.",
    })
    .optional(),
  details: z
    .string()
    .trim()
    .max(1000, "Keep the details under 1000 characters.")
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional(),
});

export const listBookingsQuerySchema = z.object({
  status: z.enum(["PENDING", "ACCEPTED", "REJECTED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"]).optional(),
  scope: z.enum(["upcoming", "past", "all"]).default("all"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const updateBookingSchema = z.object({
  action: z.enum(["accept", "reject", "start", "complete", "cancel", "no-show"]),
  reason: z
    .string()
    .trim()
    .max(CANCEL_REASON_MAX_LENGTH, `Keep the reason under ${CANCEL_REASON_MAX_LENGTH} characters.`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional(),
});

export const disputeNoShowSchema = z.object({
  note: z
    .string({ message: "Say what happened: the other side will see it." })
    .trim()
    .min(1, "Say what happened: the other side will see it.")
    .max(NO_SHOW_NOTE_MAX_LENGTH, `Keep it under ${NO_SHOW_NOTE_MAX_LENGTH} characters.`),
});

export const changeBookingTimeSchema = z.object({
  scheduledAt: z.iso
    .datetime({ offset: true, message: "Choose a new date and time." })
    .transform((value) => new Date(value)),
});

export const decideTimeChangeSchema = z.object({
  action: z.enum(["accept", "decline", "withdraw"]),
});

export const createReviewSchema = z.object({
  rating: z
    .number({ message: "Choose a rating from 1 to 5 stars." })
    .int("Choose a rating from 1 to 5 stars.")
    .min(1, "Choose a rating from 1 to 5 stars.")
    .max(5, "Choose a rating from 1 to 5 stars."),
  comment: z
    .string()
    .trim()
    .max(REVIEW_COMMENT_MAX_LENGTH, `Keep the review under ${REVIEW_COMMENT_MAX_LENGTH} characters.`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional(),
});

export const reviewReplySchema = z.object({
  reply: z
    .string({ message: "Write a reply." })
    .trim()
    .min(1, "Write a reply.")
    .max(REVIEW_REPLY_MAX_LENGTH, `Keep the reply under ${REVIEW_REPLY_MAX_LENGTH} characters.`),
});
