import { pino, type Logger } from "pino";

export type { Logger };

export interface LoggerOptions {
  level: string;
  /** Human-readable output (needs the pino-pretty dev dependency). JSON otherwise. */
  pretty?: boolean;
}

/**
 * Structured JSON logs (one line per event) that log tools can search and filter.
 * Secrets never reach the logs: cookies, auth headers and Set-Cookie are redacted.
 */
export function createLogger({ level, pretty = false }: LoggerOptions): Logger {
  return pino({
    level,
    base: { service: "servo-api" },
    redact: {
      paths: [
        "req.headers.cookie",
        "req.headers.authorization",
        'res.headers["set-cookie"]',
        "*.password",
        "*.passwordHash",
      ],
      censor: "[redacted]",
    },
    ...(pretty ? { transport: { target: "pino-pretty", options: { translateTime: "HH:MM:ss", ignore: "pid,hostname,service", singleLine: true } } } : {}),
  });
}

/** For tests: drops everything. */
export const silentLogger: Logger = pino({ level: "silent" });
