import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { pinoHttp } from "pino-http";
import type { Logger } from "pino";

const REQUEST_ID_HEADER = "x-request-id";
/** Accept the proxy's request id only if it looks like one (no log injection). */
const VALID_REQUEST_ID = /^[\w.-]{1,100}$/;

/**
 * Logs one line per request (method, path, status, duration, request id) and gives each
 * request an id, echoed in the X-Request-Id response header so problems can be traced.
 * Health checks are not logged: Docker calls them every 30 seconds.
 */
export function requestLogging(logger: Logger) {
  return pinoHttp({
    logger,
    genReqId: (req: IncomingMessage, res: ServerResponse) => {
      const incoming = req.headers[REQUEST_ID_HEADER];
      const id = typeof incoming === "string" && VALID_REQUEST_ID.test(incoming) ? incoming : randomUUID();
      res.setHeader("X-Request-Id", id);
      return id;
    },
    autoLogging: { ignore: (req) => req.url?.startsWith("/api/health") ?? false },
    customLogLevel: (_req, res, error) => {
      if (error || res.statusCode >= 500) return "error";
      if (res.statusCode >= 400) return "warn";
      return "info";
    },
    // Keep request lines short: the essentials, not every header.
    serializers: {
      req: (req: { id: string; method: string; url: string }) => ({ id: req.id, method: req.method, url: req.url }),
      res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
    },
  });
}
