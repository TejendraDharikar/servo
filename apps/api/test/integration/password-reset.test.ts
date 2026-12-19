import { beforeEach, describe, expect, it } from "vitest";
import { buildApp, buildMailingApp, createRateLimiters, prisma, request, resetDatabase, signUp } from "./helpers.js";

const { app, mail } = buildMailingApp();

/** A signed-up customer, with the "confirm your email" message already cleared away. */
async function customer(name?: string) {
  const account = await signUp(app, "CUSTOMER", name);
  await mail.reset();
  return account;
}

beforeEach(async () => {
  await resetDatabase();
  await mail.reset();
});

const forgot = (email: string) => request(app).post("/api/auth/password/forgot").send({ email });
const reset = (token: string, password: string) =>
  request(app).post("/api/auth/password/reset").send({ token, password });

/** The token in the last reset link emailed to `email`. */
async function tokenSentTo(email: string): Promise<string> {
  const sent = await mail.to(email);
  const match = /\/reset-password\?token=([\w-]+)/.exec(sent.at(-1)?.text ?? "");
  if (!match) throw new Error(`no reset link sent to ${email}`);
  return match[1];
}

describe("forgot password", () => {
  it("emails a link; it sets a new password, signs out other devices and signs in here", async () => {
    const account = await customer("Cam Customer");
    const res = await forgot(account.email.toUpperCase());
    expect(res.status).toBe(202);
    expect(res.body.message).toContain("If an account uses that email");

    const [email] = await mail.to(account.email);
    expect(email.subject).toBe("Reset your Servo password");
    expect(email.text).toContain("Hi Cam,");
    const token = await tokenSentTo(account.email);
    // Only a hash is stored.
    const stored = await prisma.passwordReset.findFirstOrThrow();
    expect(stored.tokenHash).not.toContain(token);

    const done = await reset(token, "brand-new-pass");
    expect(done.status).toBe(200);
    expect(done.body.data.user.email).toBe(account.email);
    const cookie = done.headers["set-cookie"]?.[0]?.split(";")[0] as string;
    expect((await request(app).get("/api/auth/me").set("Cookie", cookie)).status).toBe(200);
    // The session from before the reset no longer works.
    expect((await request(app).get("/api/auth/me").set("Cookie", account.cookie)).status).toBe(401);

    const login = (password: string) => request(app).post("/api/auth/login").send({ email: account.email, password });
    expect((await login("password123")).status).toBe(401);
    expect((await login("brand-new-pass")).status).toBe(200);
  });

  it("gives the same answer for an unknown email, and sends nothing", async () => {
    const res = await forgot("nobody@example.com");
    expect(res.status).toBe(202);
    expect(res.body.message).toContain("If an account uses that email");
    expect(await mail.settled()).toHaveLength(0);
    expect(await prisma.passwordReset.count()).toBe(0);
  });

  it("works once; a newer link's use stops older ones", async () => {
    const account = await customer();
    await forgot(account.email);
    const older = await tokenSentTo(account.email);
    await forgot(account.email);
    const newer = await tokenSentTo(account.email);
    expect(newer).not.toBe(older);

    expect((await reset(newer, "brand-new-pass")).status).toBe(200);
    for (const token of [newer, older]) {
      const again = await reset(token, "another-pass");
      expect(again.status).toBe(400);
      expect(again.body.message).toContain("run out or was already used");
    }
  });

  it("refuses a link that has run out, and a weak password", async () => {
    const account = await customer();
    await forgot(account.email);
    const token = await tokenSentTo(account.email);

    const weak = await reset(token, "short");
    expect(weak.status).toBe(400);
    expect(JSON.stringify(weak.body.details)).toContain("at least 8 characters");

    await prisma.passwordReset.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await reset(token, "brand-new-pass")).status).toBe(400);
  });

  it("sends nothing to deleted accounts, and their links stop working", async () => {
    const account = await customer();
    await forgot(account.email);
    const token = await tokenSentTo(account.email);
    expect(
      (await request(app).delete("/api/auth/me").set("Cookie", account.cookie).send({ password: "password123" })).status,
    ).toBe(200);
    await mail.reset();

    expect((await reset(token, "brand-new-pass")).status).toBe(400);
    expect((await forgot(account.email)).status).toBe(202);
    expect(await mail.settled()).toHaveLength(0);
  });

  it("caps links per account and requests per network", async () => {
    const account = await customer();
    for (let i = 0; i < 5; i++) await forgot(account.email);
    expect(await mail.to(account.email)).toHaveLength(3);

    const limited = buildApp({ rateLimiters: createRateLimiters() });
    const statuses = [];
    for (let i = 0; i < 11; i++) {
      statuses.push((await request(limited).post("/api/auth/password/forgot").send({ email: "x@example.com" })).status);
    }
    expect(statuses.slice(0, 10).every((s) => s === 202)).toBe(true);
    expect(statuses[10]).toBe(429);
  });
});
