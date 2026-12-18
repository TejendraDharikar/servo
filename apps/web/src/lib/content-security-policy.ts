/**
 * The site's Content-Security-Policy, set on every page in next.config.ts.
 *
 * Scripts: only this site's own files and inline scripts. Next.js writes its page data into
 * inline scripts, and allowing them without 'unsafe-inline' needs a per-request nonce, which
 * would make every page render on each visit (no static pages or 60-second caching).
 * Everything else is locked down: no plugins, no other sites framing Servo, forms post only
 * here, and pages only talk to this site, the API and Sentry.
 *
 * Images may come from any https address: photos are on Cloudinary, the seed's on Unsplash,
 * and older listings link to wherever their owner put them.
 */

interface CspSettings {
  /** NEXT_PUBLIC_API_URL: absolute in hosted setups ("https://api.example.com/api"), else "/api". */
  apiUrl?: string;
  /** NEXT_PUBLIC_SENTRY_DSN, when error tracking is on. */
  sentryDsn?: string;
  /** Next.js needs eval while developing (React's debugging). */
  isDev: boolean;
}

/** The origin of an absolute URL, or null for relative or invalid ones. */
function originOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

/**
 * Where browsers send CSP violation reports for a Sentry project: the DSN
 * https://<key>@<host>/<project id> becomes https://<host>/api/<project id>/security/?sentry_key=<key>.
 */
export function sentrySecurityEndpoint(dsn: string | undefined): string | null {
  if (!dsn) return null;
  try {
    const url = new URL(dsn);
    const segments = url.pathname.split("/").filter(Boolean);
    const projectId = segments.pop();
    if (!url.username || !projectId) return null;
    const prefix = segments.length ? `/${segments.join("/")}` : "";
    return `${url.protocol}//${url.host}${prefix}/api/${projectId}/security/?sentry_key=${url.username}`;
  } catch {
    return null;
  }
}

export function contentSecurityPolicy({ apiUrl, sentryDsn, isDev }: CspSettings): {
  policy: string;
  /** Value for the Reporting-Endpoints header, when reports go to Sentry. */
  reportingEndpoints: string | null;
} {
  const api = originOf(apiUrl);
  const sentry = originOf(sentryDsn);
  const reportTo = sentrySecurityEndpoint(sentryDsn);
  const list = (...sources: (string | null | false)[]) => [...new Set(sources.filter(Boolean))].join(" ");

  const directives: [string, string][] = [
    ["default-src", "'self'"],
    ["script-src", list("'self'", "'unsafe-inline'", isDev && "'unsafe-eval'")],
    // Inline styles: style attributes in server-rendered HTML.
    ["style-src", "'self' 'unsafe-inline'"],
    // The API's own address covers photos it serves itself (local development).
    ["img-src", list("'self'", "data:", "blob:", "https:", api)],
    ["font-src", "'self'"],
    ["connect-src", list("'self'", api, sentry)],
    ["object-src", "'none'"],
    ["base-uri", "'self'"],
    ["form-action", "'self'"],
    ["frame-ancestors", "'none'"],
  ];
  if (reportTo) {
    // report-uri for browsers that don't support report-to yet.
    directives.push(["report-uri", reportTo], ["report-to", "csp-endpoint"]);
  }
  return {
    policy: directives.map(([name, value]) => `${name} ${value}`).join("; "),
    reportingEndpoints: reportTo ? `csp-endpoint="${reportTo}"` : null,
  };
}
