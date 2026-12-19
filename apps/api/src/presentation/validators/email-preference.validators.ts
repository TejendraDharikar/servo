import { z } from "zod";

export const updateEmailPreferencesSchema = z
  .strictObject({
    messages: z.boolean().optional(),
    reminders: z.boolean().optional(),
    reviews: z.boolean().optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, "Choose which emails to change.");

/** The token comes in the query string, as in the emailed link. */
export const unsubscribeQuerySchema = z.object({
  token: z.string({ error: "This unsubscribe link is incomplete." }).min(1).max(500),
});

/** Mail apps' one-click unsubscribe posts a form ("List-Unsubscribe=One-Click"), not JSON: no body means unsubscribe. */
export const unsubscribeBodySchema = z.object({ subscribed: z.boolean().optional() }).catch({});
