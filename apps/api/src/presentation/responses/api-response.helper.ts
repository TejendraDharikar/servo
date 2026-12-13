import type { Response } from "express";

export function sendSuccess<T>(
  res: Response,
  options: {
    message?: string;
    data?: T;
    statusCode?: number;
  } = {},
): Response {
  const { message = "Success", data, statusCode = 200 } = options;

  return res.status(statusCode).json({
    success: true,
    message,
    ...(data !== undefined ? { data } : {}),
  });
}

export function sendError(
  res: Response,
  options: {
    message: string;
    statusCode?: number;
    code?: string;
    details?: unknown;
  },
): Response {
  const { message, statusCode = 500, code, details } = options;

  return res.status(statusCode).json({
    success: false,
    message,
    ...(code ? { code } : {}),
    ...(details !== undefined ? { details } : {}),
  });
}
