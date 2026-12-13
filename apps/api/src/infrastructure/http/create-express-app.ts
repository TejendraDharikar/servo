import express, { type Express, type RequestHandler, type Router } from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { createErrorHandler } from "../../presentation/middleware/error-handler.middleware.js";
import type { Logger } from "pino";
import type { ErrorReporter } from "../observability/error-reporter.js";
import { requestLogging } from "./request-logging.js";
import { notFoundMiddleware } from "../../presentation/middleware/not-found.middleware.js";

export interface ExpressAppOptions {
  apiRouter: Router;
  corsOrigin?: string;
  /** Express "trust proxy" setting: hops of reverse proxy in front of the API (0 = none). */
  trustProxy?: number;
  /** Applied to every /api request before routing. */
  apiRateLimit?: RequestHandler;
  logger: Logger;
  errorReporter: ErrorReporter;
}

export function createExpressApp({
  apiRouter,
  corsOrigin = "http://localhost:3000",
  trustProxy = 0,
  apiRateLimit,
  logger,
  errorReporter,
}: ExpressAppOptions): Express {
  const app = express();
  // Behind Caddy (or any proxy), take the client IP from X-Forwarded-For, but only from
  // the hops we trust, so clients can't fake their IP to dodge rate limits.
  app.set("trust proxy", trustProxy);

  // First, so every request (even rejected ones) gets an id and a log line.
  app.use(requestLogging(logger));

  // Security headers. The API only serves JSON, so the strict defaults are fine.
  app.use(helmet());

  app.use(
    cors({
      origin: corsOrigin,
      credentials: true,
    }),
  );

  // Request bodies here are small forms; anything bigger is refused with 413.
  app.use(express.json({ limit: "32kb" }));
  app.use(cookieParser());

  // Mount API router
  if (apiRateLimit) app.use("/api", apiRateLimit);
  app.use("/api", apiRouter);

  // 404 for unmatched routes
  app.use(notFoundMiddleware);

  // Centralized Error Handling
  app.use(createErrorHandler(errorReporter));

  return app;
}
