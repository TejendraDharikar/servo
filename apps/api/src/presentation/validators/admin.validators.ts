import { z } from "zod";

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
