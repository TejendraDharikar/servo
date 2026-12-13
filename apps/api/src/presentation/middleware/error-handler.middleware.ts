import type { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import {
  DomainError,
  NotFoundError,
  ValidationError,
  UnauthorizedError,
  ForbiddenError,
  ConflictError,
} from "../../domain/errors/index.js";
import { sendError } from "../responses/api-response.helper.js";
import type { ErrorReporter } from "../../infrastructure/observability/error-reporter.js";

/** Turns errors into JSON responses; unexpected ones are reported and answered with a 500. */
export function createErrorHandler(reporter: ErrorReporter) {
  return function errorHandlerMiddleware(error: unknown, req: Request, res: Response, _next: NextFunction): void {
    if (error instanceof NotFoundError) {
      sendError(res, {
        statusCode: 404,
        message: error.message,
        code: error.code,
      });
      return;
    }

    if (error instanceof ValidationError) {
      sendError(res, {
        statusCode: 400,
        message: error.message,
        code: error.code,
        details: error.details,
      });
      return;
    }

    if (error instanceof UnauthorizedError) {
      sendError(res, {
        statusCode: 401,
        message: error.message,
        code: error.code,
      });
      return;
    }

    if (error instanceof ForbiddenError) {
      sendError(res, {
        statusCode: 403,
        message: error.message,
        code: error.code,
      });
      return;
    }

    if (error instanceof ConflictError) {
      sendError(res, {
        statusCode: 409,
        message: error.message,
        code: error.code,
      });
      return;
    }

    if (error instanceof DomainError) {
      sendError(res, {
        statusCode: 400,
        message: error.message,
        code: error.code,
      });
      return;
    }

    if (error instanceof ZodError) {
      sendError(res, {
        statusCode: 400,
        message: "Request validation failed.",
        code: "VALIDATION_ERROR",
        details: error.issues,
      });
      return;
    }

    // Malformed or oversized request bodies, rejected by express.json().
    const httpError = error as { status?: number; type?: string } | null;
    if (httpError?.type === "entity.parse.failed") {
      sendError(res, { statusCode: 400, message: "The request body is not valid JSON.", code: "INVALID_JSON" });
      return;
    }
    if (httpError?.type === "entity.too.large") {
      sendError(res, { statusCode: 413, message: "The request body is too large.", code: "PAYLOAD_TOO_LARGE" });
      return;
    }

    reporter.report(error, {
      requestId: String(req.id),
      method: req.method,
      path: req.originalUrl,
      userId: req.auth?.sub,
    });

    sendError(res, {
      statusCode: 500,
      message: "Something went wrong on our side. Please try again.",
      code: "INTERNAL_SERVER_ERROR",
      // Lets a user quote it, and lets us find the matching log line.
      details: { requestId: String(req.id) },
    });
  };
}
