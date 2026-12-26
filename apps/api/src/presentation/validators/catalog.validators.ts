import { z } from "zod";

const optionalSearch = z.string().trim().max(100).optional();
const optionalNumber = z.coerce.number().min(0).optional();
const page = z.coerce.number().int().min(1).default(1);
const limit = z.coerce.number().int().min(1).max(50).default(12);

const searchDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-06-30.")
  .optional();

/** When they're free, how flexible their policy is, and whether they've been reliable. */
const trustFilters = {
  availableFrom: searchDay,
  availableTo: searchDay,
  cancellation: z.enum(["FLEXIBLE", "STANDARD", "STRICT"]).optional(),
  reliable: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
};

export const listServicesQuerySchema = z
  .object({
    query: optionalSearch,
    category: optionalSearch,
    providerId: z.string().trim().max(64).optional(),
    location: optionalSearch,
    minPrice: optionalNumber,
    maxPrice: optionalNumber,
    minRating: z.coerce.number().min(0).max(5).optional(),
    sort: z.enum(["rating", "popular", "price-asc", "price-desc", "newest", "soonest"]).optional(),
    ...trustFilters,
    page,
    limit,
  })
  .refine((q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice, {
    message: "minPrice cannot be greater than maxPrice.",
    path: ["minPrice"],
  });

export const listProvidersQuerySchema = z.object({
  query: optionalSearch,
  category: optionalSearch,
  location: optionalSearch,
  maxPrice: optionalNumber,
  minRating: z.coerce.number().min(0).max(5).optional(),
  verified: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  sort: z.enum(["rating", "reviews", "jobs", "price-asc"]).optional(),
  ...trustFilters,
  page,
  limit,
});

/** Optional free text: trimmed, and an empty string clears the field (null). */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional();

const optionalUrl = z
  .union([z.url({ protocol: /^https?$/ }).max(2048), z.literal("")])
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional();

export const createServiceSchema = z.object({
  categoryId: z.string().trim().min(1, "Category is required."),
  name: z.string().trim().min(3, "Name must be at least 3 characters.").max(120),
  description: optionalText(2000),
  price: z
    .number()
    .min(0, "Price cannot be negative.")
    .max(1_000_000)
    .transform((v) => Math.round(v * 100) / 100),
  /** How long the job takes, which is how much of the provider's day a booking holds. */
  durationMinutes: z
    .number()
    .int()
    .min(30, "Jobs take at least 30 minutes.")
    .max(600, "Jobs can take at most 10 hours.")
    .multipleOf(15, "Use steps of 15 minutes.")
    .optional(),
  imageUrl: optionalUrl,
  /** The domain checks the rules (quarter hours, no overlaps, long enough for a job). */
  hours: z
    .array(
      z.object({
        weekday: z.number().int().min(0).max(6),
        startMinute: z.number().int().min(0).max(24 * 60),
        endMinute: z.number().int().min(0).max(24 * 60),
      }),
    )
    .max(28, "That's more windows than a week can hold.")
    .nullable()
    .optional(),
});

export const updateServiceSchema = createServiceSchema
  .partial()
  .extend({ isActive: z.boolean().optional() })
  .refine((body) => Object.values(body).some((v) => v !== undefined), {
    message: "Provide at least one field to update.",
  });

export const updateProviderProfileSchema = z
  .object({
    profession: optionalText(100),
    bio: optionalText(2000),
    location: optionalText(120),
    avatarUrl: optionalUrl,
    cancellationPolicy: z.enum(["FLEXIBLE", "STANDARD", "STRICT"], { message: "Choose a cancellation policy." }).optional(),
  })
  .refine((body) => Object.values(body).some((v) => v !== undefined), {
    message: "Provide at least one field to update.",
  });

export const listProviderReviewsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
