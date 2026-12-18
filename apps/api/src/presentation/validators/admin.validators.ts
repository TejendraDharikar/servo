import { z } from "zod";
import { CATEGORY_ICONS } from "@servo/contracts";
import {
  CATEGORY_DESCRIPTION_MAX_LENGTH,
  CATEGORY_NAME_MAX_LENGTH,
  CATEGORY_SLUG_MAX_LENGTH,
  CATEGORY_SLUG_PATTERN,
} from "../../domain/entities/category.entity.js";

const page = z.coerce.number().int().min(1).default(1);
const limit = z.coerce.number().int().min(1).max(50).default(20);

export const reportQueueQuerySchema = z.object({
  filter: z.enum(["open", "all"]).default("open"),
  page,
  limit,
});

export const hostListQuerySchema = z.object({
  filter: z.enum(["unverified", "verified", "suspended", "all"]).default("unverified"),
  query: z.string().trim().max(100).optional(),
  page,
  limit,
});

export const providerListQuerySchema = z.object({
  filter: z.enum(["unverified", "verified", "all"]).default("unverified"),
  query: z.string().trim().max(100).optional(),
  page,
  limit,
});

/** Shown to the host, so it has to say something useful. */
export const moderationReasonSchema = z.object({
  reason: z
    .string({ message: "Tell the host why." })
    .trim()
    .min(10, "Tell the host why, in at least 10 characters.")
    .max(500, "Keep the reason under 500 characters."),
});

/** Optional note for the audit trail. */
export const moderationNoteSchema = z
  .object({
    note: z
      .string()
      .trim()
      .max(500, "Keep the note under 500 characters.")
      .transform((v) => (v === "" ? null : v))
      .nullable()
      .optional(),
  })
  .default({})
  .transform(({ note }) => ({ note: note ?? null }));

const categoryName = z
  .string({ message: "Give the category a name." })
  .trim()
  .min(2, `Give the category a name of 2 to ${CATEGORY_NAME_MAX_LENGTH} characters.`)
  .max(CATEGORY_NAME_MAX_LENGTH, `Give the category a name of 2 to ${CATEGORY_NAME_MAX_LENGTH} characters.`);
const categorySlug = z
  .string()
  .trim()
  .max(CATEGORY_SLUG_MAX_LENGTH, `Keep the link name under ${CATEGORY_SLUG_MAX_LENGTH} characters.`)
  .regex(CATEGORY_SLUG_PATTERN, 'Use lowercase letters, numbers and single hyphens, like "home-cleaning".');
const categoryDescription = z
  .string()
  .trim()
  .max(CATEGORY_DESCRIPTION_MAX_LENGTH, `Keep the description under ${CATEGORY_DESCRIPTION_MAX_LENGTH} characters.`)
  .transform((v) => (v === "" ? null : v))
  .nullable();
const categoryIcon = z.enum(CATEGORY_ICONS, { message: "Choose one of the icons." }).nullable();

export const createCategorySchema = z.object({
  name: categoryName,
  // An empty link name means "make one from the name".
  slug: categorySlug.optional().or(z.literal("").transform(() => undefined)),
  description: categoryDescription.optional(),
  iconName: categoryIcon.optional(),
});

export const updateCategorySchema = z
  .object({
    name: categoryName.optional(),
    slug: categorySlug.optional(),
    description: categoryDescription.optional(),
    iconName: categoryIcon.optional(),
    isHidden: z.boolean().optional(),
  })
  .strict();

export const reorderCategoriesSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(500),
});
