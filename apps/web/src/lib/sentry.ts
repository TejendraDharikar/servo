import type * as SentryTypes from "@sentry/nextjs";

/**
 * Error tracking with Sentry, on when NEXT_PUBLIC_SENTRY_DSN is set at build time. The SDK
 * is loaded on demand, so the site ships none of it while it's off.
 */
export const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN || undefined;

/**
 * What goes to Sentry: the error, the page path (no query), browser and device. Nothing
 * people typed or that identifies them. `satisfies ExhaustiveDataCollection` makes the build
 * fail when an SDK update adds a new kind of data, so each one is decided here first.
 */
const dataCollection = {
  userInfo: false,
  cookies: false,
  httpHeaders: { request: { allow: ["user-agent", "referer", "content-type"] }, response: false },
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
  frameContextLines: 5,
} satisfies SentryTypes.ExhaustiveDataCollection;

/** Search terms and filters live in the query string; addresses keep only the path. */
const withoutQuery = (url: string) => url.split(/[?#]/)[0];

function scrubUrls(data: Record<string, unknown> | undefined) {
  if (!data) return;
  for (const key of ["url", "from", "to"]) {
    if (typeof data[key] === "string") data[key] = withoutQuery(data[key]);
  }
}

/** Options for Sentry.init in the browser and on the server (errors only: no tracing or replay). */
export const sentryOptions = {
  dsn: SENTRY_DSN,
  environment:
    process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT || process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.NODE_ENV,
  dataCollection,
  // Errors only: no session counts (they'd make it usage tracking).
  integrations: <T extends { name: string }>(defaults: T[]) =>
    defaults.filter((integration) => !["BrowserSession", "ProcessSession"].includes(integration.name)),
  beforeSend(event: SentryTypes.ErrorEvent) {
    if (event.request?.url) event.request.url = withoutQuery(event.request.url);
    if (event.request) delete event.request.query_string;
    return event;
  },
  beforeBreadcrumb(breadcrumb: SentryTypes.Breadcrumb) {
    scrubUrls(breadcrumb.data);
    return breadcrumb;
  },
};

/** Reports an error caught by an error boundary (they don't reach Sentry on their own). */
export function captureError(error: unknown): void {
  if (!SENTRY_DSN) return;
  void import("@sentry/nextjs").then((Sentry) => Sentry.captureException(error));
}
