import { z } from "zod";
import { MESSAGE_MAX_LENGTH } from "@servo/contracts";

export const sendMessageSchema = z.object({
  // The use case trims and checks the length; this only stops oversized bodies early.
  body: z.string({ error: "Write a message first." }).max(MESSAGE_MAX_LENGTH * 2, `Keep messages under ${MESSAGE_MAX_LENGTH} characters.`),
});
