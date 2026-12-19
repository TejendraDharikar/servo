import type { RequestHandler } from "express";
import { rateLimit, type Options } from "express-rate-limit";
import { sendError } from "../responses/api-response.helper.js";

export interface RateLimiters {
  /** Every API request: stops floods without bothering real users. */
  api: RequestHandler;
  /** Failed sign-ins (successful ones don't count): slows password guessing. */
  login: RequestHandler;
  /** Account creation. */
  register: RequestHandler;
  /** Emailed links: asking for them and using them (forgot password, confirm email). */
  accountLinks: RequestHandler;
  /** Photo uploads: each one is stored, so keep a lid on them. */
  upload: RequestHandler;
  /** Messages sent on bookings and stays. */
  messages: RequestHandler;
}

const MINUTE = 60 * 1000;

function limiter(limit: number, windowMs: number, message: string, extra: Partial<Options> = {}): RequestHandler {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, res, _next, options) => {
      sendError(res, { statusCode: options.statusCode, message, code: "RATE_LIMITED" });
    },
    ...extra,
  });
}

/**
 * Per-IP limits, kept in memory: fine for one API instance. With several instances, move
 * the counters to a shared store (e.g. Redis) so the limits hold across them.
 * Behind a proxy, set TRUST_PROXY so req.ip is the client, not the proxy.
 */
export function createRateLimiters(): RateLimiters {
  return {
    api: limiter(300, MINUTE, "Too many requests. Please slow down and try again shortly."),
    login: limiter(10, 15 * MINUTE, "Too many failed sign-in attempts. Try again in 15 minutes.", {
      skipSuccessfulRequests: true,
    }),
    register: limiter(30, 60 * MINUTE, "Too many accounts created from this network. Try again later."),
    accountLinks: limiter(10, 60 * MINUTE, "Too many requests for email links from this network. Try again in an hour."),
    upload: limiter(60, 60 * MINUTE, "Too many photos uploaded. Try again in an hour."),
    messages: limiter(120, 60 * MINUTE, "Too many messages sent from this network. Try again later."),
  };
}

/** For tests and local scripts: lets everything through. */
export const noRateLimits: RateLimiters = {
  api: (_req, _res, next) => next(),
  login: (_req, _res, next) => next(),
  register: (_req, _res, next) => next(),
  accountLinks: (_req, _res, next) => next(),
  upload: (_req, _res, next) => next(),
  messages: (_req, _res, next) => next(),
};
