import { z } from "zod";
import { SENTRY_DSN, sentryOptions } from "@/lib/sentry";

// Runs in the browser before the app starts, so before any zod schema is built.
// Zod otherwise probes `Function("")` to compile faster validators; our CSP forbids eval,
// so the browser blocks the probe and reports a violation on every page, even though zod
// catches the error and falls back.
z.config({ jitless: true });

// Without a DSN this is empty after the build.
if (SENTRY_DSN) {
  void import("@sentry/nextjs").then((Sentry) => Sentry.init(sentryOptions));
}
