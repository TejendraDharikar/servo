import { beforeEach, describe, expect, it } from "vitest";
import { buildMailingApp, createCategory, prisma, request, resetDatabase, signUp } from "./helpers.js";

const { app, mail } = buildMailingApp();

beforeEach(async () => {
  await resetDatabase();
  await mail.reset();
});

const confirm = (token: string) => request(app).post("/api/auth/email/confirm").send({ token });
const resend = (cookie: string) => request(app).post("/api/auth/email/resend").set("Cookie", cookie);
const me = async (cookie: string) => (await request(app).get("/api/auth/me").set("Cookie", cookie)).body.data.user;

/** The token in the last "confirm your email" link sent to `email`. */
async function confirmTokenFor(email: string): Promise<string> {
  const sent = (await mail.to(email)).filter((m) => m.subject === "Confirm your email for Servo");
  const match = /\/confirm-email\?token=([\w-]+)/.exec(sent.at(-1)?.text ?? "");
  if (!match) throw new Error(`no confirm link sent to ${email}`);
  return match[1];
}

const day = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

describe("confirming your email", () => {
  it("sign-up sends a link; a pro can't publish until they open it", async () => {
    const category = await createCategory();
    const pro = await signUp(app, "PROVIDER", "Pat Provider", { confirmed: false });
    expect(pro.user.user.emailVerified).toBe(false);
    const [email] = await mail.to(pro.email);
    expect(email.subject).toBe("Confirm your email for Servo");
    expect(email.text).toContain("Hi Pat,");
    expect(email.text).toContain("works for 3 days");

    const publish = () =>
      request(app).post("/api/services").set("Cookie", pro.cookie).send({ name: "Window washing", categoryId: category.id, price: 40 });
    const refused = await publish();
    expect(refused.status).toBe(403);
    expect(refused.body.message).toContain("Confirm your email before you publish services");
    expect(refused.body.message).toContain(pro.email);

    // Opened on any device: no sign-in needed.
    const token = await confirmTokenFor(pro.email);
    const done = await confirm(token);
    expect(done.status).toBe(200);
    expect(done.body.message).toContain(`${pro.email} is confirmed`);
    expect((await me(pro.cookie)).emailVerified).toBe(true);
    expect((await publish()).status).toBe(201);

    // Opening it again is harmless.
    expect((await confirm(token)).status).toBe(200);
    // Only a hash is stored.
    expect((await prisma.emailVerification.findFirstOrThrow()).tokenHash).not.toContain(token);
  });

  it("a host can't list a room until they confirm", async () => {
    const host = await signUp(app, "CUSTOMER", "Hana Host", { confirmed: false });
    await request(app)
      .put("/api/hosting/profile")
      .set("Cookie", host.cookie)
      .send({ about: "I work from home and keep a quiet, tidy flat.", phone: "+1 555 0100" })
      .expect(200);
    const list = () =>
      request(app).post("/api/hosting/listings").set("Cookie", host.cookie).send({
        title: "Bright room by the park",
        description: "A sunny double room with a desk, five minutes from the station.",
        area: "Riverside",
        address: "14 Linden Court, Flat 2",
        roomType: "PRIVATE_ROOM",
        stayType: "NIGHTLY",
        price: 45,
        availableFrom: day(0),
        minStay: 2,
        furnished: true,
      });
    const refused = await list();
    expect(refused.status).toBe(403);
    expect(refused.body.message).toContain("Confirm your email before you list rooms");

    expect((await confirm(await confirmTokenFor(host.email))).status).toBe(200);
    expect((await list()).status).toBe(201);
  });

  it("customers can book without confirming", async () => {
    const category = await createCategory();
    const pro = await signUp(app, "PROVIDER");
    const service = await request(app)
      .post("/api/services")
      .set("Cookie", pro.cookie)
      .send({ name: "Window washing", categoryId: category.id, price: 40 });
    const customer = await signUp(app, "CUSTOMER", undefined, { confirmed: false });
    const date = new Date();
    date.setUTCDate(date.getUTCDate() + 2);
    date.setUTCHours(10, 0, 0, 0);
    const booked = await request(app)
      .post("/api/bookings")
      .set("Cookie", customer.cookie)
      .send({ serviceId: service.body.data.id, scheduledAt: date.toISOString(), address: "12 Harbor Lane" });
    expect(booked.status).toBe(201);
  });

  it("sends a new link on request, up to 3 an hour; a newer link's use stops older ones", async () => {
    const pro = await signUp(app, "PROVIDER", undefined, { confirmed: false });
    const first = await confirmTokenFor(pro.email);
    const again = await resend(pro.cookie);
    expect(again.status).toBe(202);
    expect(again.body.message).toContain(`We've sent a new link to ${pro.email}`);
    const second = await confirmTokenFor(pro.email);
    expect(second).not.toBe(first);
    expect((await resend(pro.cookie)).status).toBe(202); // the third this hour
    const capped = await resend(pro.cookie);
    expect(capped.status).toBe(409);
    expect(capped.body.message).toContain("Check your spam folder");

    expect((await confirm(second)).status).toBe(200);
    // Once confirmed, an older link just says so; asking for another is refused.
    expect((await confirm(first)).status).toBe(200);
    const confirmed = await resend(pro.cookie);
    expect(confirmed.status).toBe(409);
    expect(confirmed.body.message).toBe("Your email is already confirmed.");
    expect((await request(app).post("/api/auth/email/resend")).status).toBe(401);
  });

  it("refuses a made-up link and one that has run out", async () => {
    const pro = await signUp(app, "PROVIDER", undefined, { confirmed: false });
    const madeUp = await confirm("made-up");
    expect(madeUp.status).toBe(400);
    expect(madeUp.body.message).toContain("doesn't work");

    const token = await confirmTokenFor(pro.email);
    await prisma.emailVerification.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    const expired = await confirm(token);
    expect(expired.status).toBe(400);
    expect(expired.body.message).toContain("run out");
    expect((await me(pro.cookie)).emailVerified).toBe(false);
  });

  it("deleted accounts' links stop working", async () => {
    const account = await signUp(app, "CUSTOMER", undefined, { confirmed: false });
    const token = await confirmTokenFor(account.email);
    await request(app).delete("/api/auth/me").set("Cookie", account.cookie).send({ password: "password123" }).expect(200);
    expect((await confirm(token)).status).toBe(400);
  });
});
