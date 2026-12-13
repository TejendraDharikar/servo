import { z } from "zod";

export const createBookingSchema = z.object({
  serviceId: z.string().trim().min(1, "Service is required."),
  scheduledAt: z.iso
    .datetime({ offset: true, message: "Enter a valid date and time." })
    .transform((value) => new Date(value)),
  address: z.string().trim().min(5, "Enter the full address.").max(300),
  details: z
    .string()
    .trim()
    .max(1000, "Keep the details under 1000 characters.")
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional(),
});

export const listBookingsQuerySchema = z.object({
  status: z.enum(["PENDING", "ACCEPTED", "REJECTED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]).optional(),
  scope: z.enum(["upcoming", "past", "all"]).default("all"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const updateBookingSchema = z.object({
  action: z.enum(["accept", "reject", "start", "complete", "cancel"]),
});
