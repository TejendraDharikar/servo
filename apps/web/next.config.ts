import path from "node:path";
import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import { contentSecurityPolicy } from "./src/lib/content-security-policy";

// The monorepo root: lets standalone builds include the workspace packages (@servo/*).
const workspaceRoot = path.resolve(process.cwd(), "../..");

// Built from public settings, which are fixed at build time like the rest of the client code.
const csp = contentSecurityPolicy({
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api",
  sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN || undefined,
  isDev: process.env.NODE_ENV === "development",
});

/** Sent with every page. HSTS only takes effect over HTTPS, so it is harmless locally. */
const securityHeaders = [
  { key: "Content-Security-Policy", value: csp.policy },
  ...(csp.reportingEndpoints ? [{ key: "Reporting-Endpoints", value: csp.reportingEndpoints }] : []),
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // Self-contained server in .next/standalone, used by the Docker image.
  output: "standalone",
  outputFileTracingRoot: workspaceRoot,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
  turbopack: {
    root: workspaceRoot,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// With a Sentry auth token (set in CI or Vercel, never committed), production builds upload
// source maps so stack traces show the original code. Without one the build is unchanged.
const uploadSourceMaps = Boolean(
  process.env.SENTRY_AUTH_TOKEN && process.env.SENTRY_ORG && process.env.SENTRY_PROJECT,
);

export default uploadSourceMaps
  ? withSentryConfig(nextConfig, {
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
      authToken: process.env.SENTRY_AUTH_TOKEN,
      silent: !process.env.CI,
      widenClientFileUpload: true,
    })
  : nextConfig;
