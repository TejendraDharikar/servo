import { beforeEach, describe, expect, it } from "vitest";
import { buildApp, createRateLimiters, request, resetDatabase, signUp } from "./helpers.js";

beforeEach(resetDatabase);

describe("rate limits (behind one trusted proxy)", () => {
  it("blocks an IP after 10 failed sign-ins, without affecting other IPs or the real user", async () => {
    // Fresh limiters per test so counts don't leak between tests.
    const app = buildApp({ rateLimiters: createRateLimiters(), trustProxy: 1 });
    const { email } = await signUp(app, "CUSTOMER");
    const attacker = "203.0.113.7";
    const fail = () =>
      request(app).post("/api/auth/login").set("X-Forwarded-For", attacker).send({ email, password: "wrong-password" });

    for (let i = 0; i < 10; i++) expect((await fail()).status).toBe(401);
    const blocked = await fail();
    expect(blocked.status).toBe(429);
    expect(blocked.body).toMatchObject({ success: false, code: "RATE_LIMITED" });
    expect(blocked.headers["ratelimit-policy"] ?? blocked.headers["ratelimit"]).toBeDefined();

    const otherIp = await request(app)
      .post("/api/auth/login")
      .set("X-Forwarded-For", "198.51.100.20")
      .send({ email, password: "password123" });
    expect(otherIp.status).toBe(200);
  });

  it("doesn't count successful sign-ins", async () => {
    const app = buildApp({ rateLimiters: createRateLimiters(), trustProxy: 1 });
    const { email } = await signUp(app, "CUSTOMER");
    for (let i = 0; i < 12; i++) {
      const res = await request(app).post("/api/auth/login").set("X-Forwarded-For", "192.0.2.1").send({ email, password: "password123" });
      expect(res.status).toBe(200);
    }
  });

  it("ignores X-Forwarded-For when no proxy is trusted, so clients can't dodge the limit", async () => {
    const app = buildApp({ rateLimiters: createRateLimiters(), trustProxy: 0 });
    const { email } = await signUp(app, "CUSTOMER");
    for (let i = 0; i < 10; i++) {
      await request(app).post("/api/auth/login").set("X-Forwarded-For", `10.0.0.${i}`).send({ email, password: "nope-nope" });
    }
    const res = await request(app).post("/api/auth/login").set("X-Forwarded-For", "10.0.0.99").send({ email, password: "nope-nope" });
    expect(res.status).toBe(429);
  });
});
