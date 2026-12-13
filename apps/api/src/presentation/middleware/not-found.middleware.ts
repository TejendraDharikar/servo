import type { Request, Response } from "express";
import { sendError } from "../responses/api-response.helper.js";

export function notFoundMiddleware(req: Request, res: Response): void {
  sendError(res, {
    statusCode: 404,
    message: `Resource not found at ${req.method} ${req.originalUrl}`,
    code: "NOT_FOUND",
  });
}
