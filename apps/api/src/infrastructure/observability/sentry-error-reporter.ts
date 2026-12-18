import * as Sentry from "@sentry/node";
import type { ExhaustiveDataCollection } from "@sentry/node";
import type { ErrorContext, ErrorReporter } from "./error-reporter.js";

/**
 * What goes to Sentry with an error: the stack, the request's method, path (no query) and id,
 * and the user's id. Nothing people typed or that identifies them (bodies, cookies, IPs,
 * emails, search terms, local variables). `satisfies ExhaustiveDataCollection` makes the build
 * fail when an SDK update adds a new kind of data, so each one is decided here first.
 */
export const SENTRY_DATA_COLLECTION = {
  userInfo: false,
  cookies: false,
  httpHeaders: { request: { allow: ["user-agent", "content-type", "x-request-id"] }, response: false },
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
  frameContextLines: 5,
} satisfies ExhaustiveDataCollection;

export interface SentryOptions {
  dsn: string;
  environment: string;
  /** The deployed commit, so errors can be matched to a release. */
  release?: string;
}

/**
 * Starts the SDK for errors only: no tracing, profiling, logs or session counts. Its own crash
 * handlers are left out because server.ts handles crashes (reporting them through `reportCrash`).
 */
export function initSentry({ dsn, environment, release }: SentryOptions): void {
  Sentry.init({
    dsn,
    environment,
    release,
    dataCollection: SENTRY_DATA_COLLECTION,
    integrations: (defaults) =>
      defaults.filter(
        (integration) => !["OnUncaughtException", "OnUnhandledRejection", "ProcessSession"].includes(integration.name),
      ),
  });
}

/** Sends unexpected request errors to Sentry, tagged with what's needed to find them in the logs. */
export const sentryErrorReporter: ErrorReporter = {
  report(error: unknown, context: ErrorContext) {
    Sentry.withScope((scope) => {
      if (context.requestId) scope.setTag("request_id", context.requestId);
      if (context.userId) scope.setUser({ id: context.userId });
      scope.setContext("request", {
        method: context.method,
        // The query can hold what people searched for.
        path: context.path?.split("?")[0],
      });
      Sentry.captureException(error);
    });
  },
};

/** Reports an error that's about to stop the process, and waits (briefly) until it's sent. */
export async function reportCrash(error: unknown): Promise<void> {
  Sentry.captureException(error, { level: "fatal" });
  await Sentry.flush(2000);
}

/** Sends anything still queued, e.g. before a graceful shutdown. */
export function flushSentry(): Promise<boolean> {
  return Sentry.flush(2000);
}

/** Reports to every reporter given (e.g. the log and Sentry). */
export function combineReporters(...reporters: ErrorReporter[]): ErrorReporter {
  return {
    report(error, context) {
      for (const reporter of reporters) reporter.report(error, context);
    },
  };
}
