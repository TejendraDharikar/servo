import { z } from "zod";

export const listNotificationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

/** `{ ids: [...] }` or `{ all: true }`. */
export const markNotificationsReadSchema = z.union([
  z.object({ ids: z.array(z.string().trim().min(1).max(100)).min(1, "Choose which to mark read.").max(100) }).strict(),
  z.object({ all: z.literal(true) }).strict(),
]);
