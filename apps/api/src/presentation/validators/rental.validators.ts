import { z } from "zod";
import { MAX_ROOM_PHOTOS } from "@servo/contracts";
import { parseCalendarDate } from "../../domain/values/calendar-date.js";

const calendarDate = z
  .string({ message: "Choose a date." })
  .trim()
  .transform((value, ctx) => {
    const date = parseCalendarDate(value);
    if (!date) {
      ctx.addIssue({ code: "custom", message: "Enter a date as YYYY-MM-DD." });
      return z.NEVER;
    }
    return date;
  });

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `Keep ${label} under ${max} characters.`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional();

const optionalUrl = z
  .union([z.url({ protocol: /^https?$/, message: "Enter a full link starting with https://" }).max(2048), z.literal("")])
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional();

const photoList = z
  .array(z.url({ protocol: /^https?$/, message: "Each photo needs a full link starting with https://" }).max(2048), {
    message: "Send the photos as a list.",
  })
  .max(MAX_ROOM_PHOTOS, `A room can have up to ${MAX_ROOM_PHOTOS} photos.`)
  .refine((photos) => new Set(photos).size === photos.length, "Each photo can only be added once.");

const money = (label: string) =>
  z
    .number({ message: `Enter the ${label}.` })
    .max(1_000_000, `That ${label} is too high.`)
    .transform((v) => Math.round(v * 100) / 100);

export const upsertHostProfileSchema = z.object({
  about: z
    .string()
    .trim()
    .min(20, "Tell renters a little about yourself (at least 20 characters).")
    .max(1000, "Keep it under 1000 characters."),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[\d\s().-]{7,20}$/, "Enter a phone number renters can reach you on."),
});

const listingFields = {
  title: z.string().trim().min(5, "Give the room a title of at least 5 characters.").max(120),
  description: z.string().trim().min(20, "Describe the room in at least 20 characters.").max(4000),
  area: z.string().trim().min(2, "Enter the neighbourhood or city.").max(120),
  address: z.string().trim().min(5, "Enter the full address.").max(300),
  roomType: z.enum(["PRIVATE_ROOM", "SHARED_ROOM", "ENTIRE_PLACE"], { message: "Choose a room type." }),
  stayType: z.enum(["MONTHLY", "NIGHTLY"], { message: "Choose monthly or nightly." }),
  price: money("price").refine((v) => v > 0, "Price must be more than zero."),
  deposit: money("deposit").refine((v) => v >= 0, "Deposit cannot be negative.").nullable().optional(),
  availableFrom: calendarDate,
  minStay: z.number({ message: "Enter the minimum stay." }).int("Use a whole number.").min(1, "At least 1."),
  furnished: z.boolean().optional(),
  houseRules: optionalText(2000, "the house rules"),
  photos: photoList,
  /** The single photo older clients send; becomes the cover. */
  photoUrl: optionalUrl,
};

export const createListingSchema = z
  .object({ ...listingFields, photos: photoList.optional() })
  .transform(({ photoUrl, ...v }) => ({
    ...v,
    deposit: v.deposit ?? null,
    furnished: v.furnished ?? false,
    houseRules: v.houseRules ?? null,
    photos: v.photos ?? (photoUrl ? [photoUrl] : []),
  }));

export const updateListingSchema = z
  .object({ ...listingFields, isActive: z.boolean() })
  .partial()
  .refine((body) => Object.values(body).some((v) => v !== undefined), {
    message: "Provide at least one field to update.",
  })
  .transform(({ photoUrl, ...changes }) => ({ ...changes, cover: photoUrl }));

export const searchListingsQuerySchema = z
  .object({
    area: z.string().trim().max(100).optional(),
    stayType: z.enum(["MONTHLY", "NIGHTLY"]).optional(),
    roomType: z.enum(["PRIVATE_ROOM", "SHARED_ROOM", "ENTIRE_PLACE"]).optional(),
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
    moveIn: z
      .string()
      .trim()
      .refine((v) => parseCalendarDate(v) !== null, "Enter a date as YYYY-MM-DD.")
      .optional(),
    furnished: z
      .enum(["true", "false"])
      .transform((v) => v === "true")
      .optional(),
    sort: z.enum(["newest", "price-asc", "price-desc"]).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
  })
  .refine((q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice, {
    message: "minPrice cannot be greater than maxPrice.",
    path: ["minPrice"],
  });

export const reportListingSchema = z.object({
  reason: z.enum(["SCAM", "MISLEADING", "UNSAFE", "DISCRIMINATION", "INAPPROPRIATE", "OTHER"], {
    message: "Choose a reason.",
  }),
  details: optionalText(1000, "the details"),
});

export const createRentalSchema = z.object({
  listingId: z.string().trim().min(1, "Room is required."),
  startDate: calendarDate,
  endDate: calendarDate,
  message: optionalText(1000, "the message"),
});

export const listRentalsQuerySchema = z.object({
  as: z.enum(["renter", "host"]).default("renter"),
  scope: z.enum(["upcoming", "past", "all"]).default("all"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const updateRentalSchema = z.object({
  action: z.enum(["accept", "decline", "start", "end", "cancel"]),
});
