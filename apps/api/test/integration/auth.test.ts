import { beforeEach, describe, expect, it } from "vitest";
import { buildApp, COOKIE, request, resetDatabase, signUp } from "./helpers.js";

const app = buildApp();

beforeEach(resetDatabase);

describe("auth API", () => {
  it("registers, keeps the session in an httpOnly cookie, and signs out", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "Ada", email: "Ada@Example.com", password: "password123" });
    expect(res.status).toBe(201);
    expect(res.body.data.user).toMatchObject({ email: "ada@example.com", role: "CUSTOMER" });
    expect(res.body.data.user).not.toHaveProperty("passwordHash");
    const setCookie = res.headers["set-cookie"][0];
    expect(setCookie).toMatch(new RegExp(`^${COOKIE}=`));
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);

    const cookie = setCookie.split(";")[0];
    const me = await request(app).get("/api/auth/me").set("Cookie", cookie);
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe("ada@example.com");

    const out = await request(app).post("/api/auth/logout").set("Cookie", cookie);
    expect(out.headers["set-cookie"][0]).toMatch(new RegExp(`^${COOKIE}=;`));
  });

  it("refuses a duplicate email and explains invalid input per field", async () => {
    await signUp(app, "CUSTOMER");
    const { email } = await signUp(app, "CUSTOMER");
    const dup = await request(app).post("/api/auth/register").send({ name: "Someone Else", email, password: "password123" });
    expect(dup.status).toBe(409);

    const bad = await request(app).post("/api/auth/register").send({ name: "", email: "nope", password: "short" });
    expect(bad.status).toBe(400);
    expect(bad.body.code).toBe("VALIDATION_ERROR");
    const fields = bad.body.details.map((d: { path: string[] }) => d.path[0]);
    expect(fields).toEqual(expect.arrayContaining(["name", "email", "password"]));
  });

  it("gives one message for a wrong password and an unknown email", async () => {
    const { email } = await signUp(app, "CUSTOMER");
    const wrong = await request(app).post("/api/auth/login").send({ email, password: "wrong-password" });
    const unknown = await request(app).post("/api/auth/login").send({ email: "x@example.com", password: "password123" });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.message).toBe(unknown.body.message);
  });

  it("rejects missing or tampered sessions", async () => {
    expect((await request(app).get("/api/auth/me")).status).toBe(401);
    expect((await request(app).get("/api/auth/me").set("Cookie", `${COOKIE}=not-a-jwt`)).status).toBe(401);
  });
});

describe("HTTP hardening", () => {
  it("sends security headers and hides the framework", async () => {
    const res = await request(app).get("/api/health");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-frame-options"]).toBeDefined();
    expect(res.headers["content-security-policy"]).toBeDefined();
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });

  it("answers malformed JSON with 400, not 500", async () => {
    const res = await request(app).post("/api/auth/login").set("Content-Type", "application/json").send("{bad json");
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("INVALID_JSON");
  });

  it("refuses oversized bodies with 413", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "a@example.com", password: "x".repeat(40_000) });
    expect(res.status).toBe(413);
    expect(res.body.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("returns JSON 404s for unknown routes", async () => {
    const res = await request(app).get("/api/nope");
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});
