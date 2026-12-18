import type { Instrumentation } from "next";
import { SENTRY_DSN, sentryOptions } from "@/lib/sentry";

/** Starts Sentry in the Next.js server (Node.js or edge) when a DSN is set. */
export async function register() {
  if (!SENTRY_DSN) return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.init(sentryOptions);
}

/** Errors thrown while rendering pages or running route handlers on the server. */
export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (!SENTRY_DSN) return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.captureRequestError(...args);
};
