import type { Logger } from "pino";

export interface ErrorContext {
  requestId?: string;
  method?: string;
  path?: string;
  userId?: string;
}

/**
 * Where unexpected errors (bugs, outages) go. Expected errors such as validation failures
 * or "not found" are answered normally and never reported.
 *
 * The default writes them to the log. To send them to an error tracker as well (Sentry,
 * Honeybadger, ...), implement this interface and pass it to createApp in server.ts.
 */
export interface ErrorReporter {
  report(error: unknown, context: ErrorContext): void;
}

export function logErrorReporter(logger: Logger): ErrorReporter {
  return {
    report(error, context) {
      logger.error({ err: error, ...context }, "Unexpected error");
    },
  };
}
