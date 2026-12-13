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

export function errorHandlerMiddleware(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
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

  console.error("Unhandled application error:", error);

  sendError(res, {
    statusCode: 500,
    message: "Internal server error.",
    code: "INTERNAL_SERVER_ERROR",
  });
}
