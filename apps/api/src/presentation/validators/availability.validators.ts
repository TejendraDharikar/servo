import { z } from "zod";

// The domain checks the rules (quarter hours, order, how far ahead); these check the shape.
const calendarDay = z
  .string({ message: "Choose a date." })
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a date as YYYY-MM-DD.");

const minuteOfDay = z.number().int().min(0).max(24 * 60);

export const setWorkingHoursSchema = z.object({
  hours: z
    .array(
      z.object({
        weekday: z.number().int().min(0).max(6),
        startMinute: minuteOfDay,
        endMinute: minuteOfDay,
      }),
    )
    .max(7),
});

export const addTimeOffSchema = z.object({
  startDate: calendarDay,
  endDate: calendarDay,
  note: z
    .string()
    .trim()
    .max(200, "Keep the note under 200 characters.")
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional(),
});

export const serviceAvailabilityQuerySchema = z.object({ date: calendarDay });
