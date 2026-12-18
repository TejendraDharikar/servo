import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { gunzipSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  combineReporters,
  flushSentry,
  initSentry,
  sentryErrorReporter,
} from "../../src/infrastructure/observability/sentry-error-reporter.js";

/** A stand-in for Sentry's ingest endpoint that keeps every event it's sent. */
let server: Server;
const events: Record<string, any>[] = [];

beforeAll(async () => {
  server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      let body = Buffer.concat(chunks);
      if (req.headers["content-encoding"] === "gzip") body = gunzipSync(body);
      // An envelope: a header line, then item header / item payload pairs.
      const lines = body.toString("utf8").split("\n").filter(Boolean);
      for (let i = 1; i + 1 < lines.length; i += 2) {
        if (JSON.parse(lines[i]).type === "event") events.push(JSON.parse(lines[i + 1]));
      }
      res.writeHead(200, { "Content-Type": "application/json" }).end("{}");
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  initSentry({ dsn: `http://publickey@127.0.0.1:${port}/42`, environment: "test", release: "abc123" });
});

afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

describe("Sentry error reporting", () => {
  it("sends the error with its request id, method, path and user id, and nothing personal", async () => {
    const logged: unknown[] = [];
    const reporter = combineReporters({ report: (error) => logged.push(error) }, sentryErrorReporter);
    const error = new Error("database exploded");

    reporter.report(error, {
      requestId: "req-1",
      method: "GET",
      path: "/api/services?query=jane%40example.com",
      userId: "user-9",
    });
    expect(await flushSentry()).toBe(true);

    expect(logged).toEqual([error]);
    expect(events).toHaveLength(1);
    const [event] = events;
    expect(event.exception.values[0]).toMatchObject({ type: "Error", value: "database exploded" });
    expect(event.exception.values[0].stacktrace.frames.length).toBeGreaterThan(0);
    expect(event).toMatchObject({ environment: "test", release: "abc123", tags: { request_id: "req-1" } });
    expect(event.contexts.request).toEqual({ method: "GET", path: "/api/services" });
    // Only the opaque id: no email, name or IP address.
    expect(event.user).toEqual({ id: "user-9" });
    // Anywhere outside the stack trace (whose context lines are source code, here this test's).
    expect(JSON.stringify({ ...event, exception: undefined })).not.toContain("example.com");
    expect(event.request?.cookies).toBeUndefined();
    expect(event.request?.data).toBeUndefined();
  });
});
