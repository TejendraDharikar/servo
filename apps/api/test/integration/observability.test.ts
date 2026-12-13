import { describe, expect, it } from "vitest";
import type { ErrorContext, ErrorReporter } from "../../src/infrastructure/observability/error-reporter.js";
import { PrismaCatalogQueryService } from "../../src/infrastructure/repositories/prisma-catalog-query.service.js";
import { buildApp, request } from "./helpers.js";

describe("request ids", () => {
  const app = buildApp();

  it("gives every response an X-Request-Id", async () => {
    const res = await request(app).get("/api/categories");
    expect(res.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("keeps a sane id from the proxy and replaces anything odd", async () => {
    const kept = await request(app).get("/api/categories").set("X-Request-Id", "edge-123.abc");
    expect(kept.headers["x-request-id"]).toBe("edge-123.abc");
    const replaced = await request(app).get("/api/categories").set("X-Request-Id", "bad id <script>");
    expect(replaced.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe("unexpected errors", () => {
  it("are reported with their request id and answered with a 500 that quotes it", async () => {
    const reported: { error: unknown; context: ErrorContext }[] = [];
    const reporter: ErrorReporter = { report: (error, context) => reported.push({ error, context }) };
    const broken = new PrismaCatalogQueryService();
    broken.listCategories = async () => {
      throw new Error("database exploded");
    };
    const app = buildApp({ overrides: { catalogQueries: broken, errorReporter: reporter } });

    const res = await request(app).get("/api/categories");
    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({ success: false, code: "INTERNAL_SERVER_ERROR" });
    expect(res.body.message).not.toContain("exploded");
    expect(res.body.details.requestId).toBe(res.headers["x-request-id"]);

    expect(reported).toHaveLength(1);
    expect((reported[0].error as Error).message).toBe("database exploded");
    expect(reported[0].context).toMatchObject({ requestId: res.headers["x-request-id"], method: "GET", path: "/api/categories" });
  });

  it("are not raised for ordinary client errors", async () => {
    const reported: unknown[] = [];
    const app = buildApp({ overrides: { errorReporter: { report: (e) => reported.push(e) } } });
    await request(app).get("/api/services/nope");
    await request(app).post("/api/auth/login").send({});
    expect(reported).toHaveLength(0);
  });
});
