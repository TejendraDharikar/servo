import { beforeEach, describe, expect, it } from "vitest";
import { buildMailingApp, createCategory, jobAt, request, resetDatabase, signUp } from "./helpers.js";

const { app, mail } = buildMailingApp();

beforeEach(async () => {
  await resetDatabase();
  await mail.reset();
});

const prefs = (cookie: string) => request(app).get("/api/email-preferences").set("Cookie", cookie);
const setPrefs = (cookie: string, body: object) => request(app).put("/api/email-preferences").set("Cookie", cookie).send(body);

/** A booking request from a customer to a pro, with the request email already sent. */
async function booking() {
  const category = await createCategory();
  const provider = await signUp(app, "PROVIDER", "Pat Provider");
  const customer = await signUp(app, "CUSTOMER", "Cam Customer");
  const service = await request(app)
    .post("/api/services")
    .set("Cookie", provider.cookie)
    .send({ name: "Window washing", categoryId: category.id, price: 40 });
  const booked = await request(app)
    .post("/api/bookings")
    .set("Cookie", customer.cookie)
    .send({ serviceId: service.body.data.id, scheduledAt: jobAt(2), address: "12 Harbor Lane" });
  expect(booked.status).toBe(201);
  const id = booked.body.data.id as string;
  const message = (body: string) =>
    request(app).post(`/api/bookings/${id}/messages`).set("Cookie", customer.cookie).send({ body }).expect(201);
  return { provider, customer, id, message };
}

/** The unsubscribe token in the newest email to `address`. */
async function tokenIn(address: string): Promise<string> {
  const emails = await mail.to(address);
  const match = /\/unsubscribe\?token=([^\s"&]+)/.exec(emails.at(-1)?.text ?? "");
  if (!match) throw new Error(`no unsubscribe link in the email to ${address}`);
  return decodeURIComponent(match[1]);
}

describe("email settings", () => {
  it("start with every optional email on, and save changes", async () => {
    const user = await signUp(app, "CUSTOMER");
    expect((await prefs(user.cookie)).body.data).toEqual({ messages: true, reminders: true, reviews: true });

    const saved = await setPrefs(user.cookie, { reminders: false });
    expect(saved.status).toBe(200);
    expect(saved.body.data).toEqual({ messages: true, reminders: false, reviews: true });
    expect((await prefs(user.cookie)).body.data).toEqual({ messages: true, reminders: false, reviews: true });
  });

  it("refuse empty or unknown changes, and strangers", async () => {
    const user = await signUp(app, "CUSTOMER");
    expect((await setPrefs(user.cookie, {})).status).toBe(400);
    expect((await setPrefs(user.cookie, { bookings: false })).status).toBe(400);
    expect((await setPrefs(user.cookie, { messages: "no" })).status).toBe(400);
    expect((await request(app).get("/api/email-preferences")).status).toBe(401);
    expect((await request(app).put("/api/email-preferences").send({ messages: false })).status).toBe(401);
  });

  it("stop message emails for people who turned them off, but not booking updates", async () => {
    const b = await booking();
    expect((await mail.to(b.provider.email)).map((m) => m.subject)).toContain("New booking request: Window washing");
    await setPrefs(b.provider.cookie, { messages: false }).expect(200);
    await mail.reset();

    await b.message("Is street parking OK?");
    await request(app).patch(`/api/bookings/${b.id}`).set("Cookie", b.customer.cookie).send({ action: "cancel" }).expect(200);
    expect((await mail.to(b.provider.email)).map((m) => m.subject)).toEqual(["Booking cancelled: Window washing"]);
  });
});

describe("unsubscribe links", () => {
  it("come in message emails, show what they're for, unsubscribe, and can be undone", async () => {
    const b = await booking();
    await mail.reset();
    await b.message("Is street parking OK?");
    const [email] = await mail.to(b.provider.email);
    expect(email.headers?.["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    const token = await tokenIn(b.provider.email);

    const link = await request(app).get("/api/email-preferences/unsubscribe").query({ token });
    expect(link.status).toBe(200);
    expect(link.body.data).toEqual({ topic: "messages", email: `p•••@example.com`, subscribed: true });

    const off = await request(app).post("/api/email-preferences/unsubscribe").query({ token }).send({});
    expect(off.status).toBe(200);
    expect(off.body.data.subscribed).toBe(false);
    expect((await prefs(b.provider.cookie)).body.data).toEqual({ messages: false, reminders: true, reviews: true });

    const undo = await request(app).post("/api/email-preferences/unsubscribe").query({ token }).send({ subscribed: true });
    expect(undo.body.data.subscribed).toBe(true);
    expect((await prefs(b.provider.cookie)).body.data.messages).toBe(true);
  });

  it("unsubscribe at once from a mail app's one-click form post", async () => {
    const b = await booking();
    await mail.reset();
    await b.message("Hello!");
    const token = await tokenIn(b.provider.email);

    const res = await request(app)
      .post("/api/email-preferences/unsubscribe")
      .query({ token })
      .type("form")
      .send("List-Unsubscribe=One-Click");
    expect(res.status).toBe(200);
    expect((await prefs(b.provider.cookie)).body.data.messages).toBe(false);

    await mail.reset();
    await b.message("Are you there?");
    expect(await mail.to(b.provider.email)).toEqual([]);
  });

  it("refuse made-up tokens and links of deleted accounts", async () => {
    const bad = await request(app).get("/api/email-preferences/unsubscribe").query({ token: "abc.def" });
    expect(bad.status).toBe(404);
    expect(bad.body.message).toBe("This unsubscribe link doesn't work. You can choose your emails in your account settings.");
    expect((await request(app).post("/api/email-preferences/unsubscribe").query({ token: "abc.def" })).status).toBe(404);
    expect((await request(app).get("/api/email-preferences/unsubscribe")).status).toBe(400);

    const b = await booking();
    await mail.reset();
    await b.message("Hello!");
    const token = await tokenIn(b.provider.email);
    await request(app).delete("/api/auth/me").set("Cookie", b.provider.cookie).send({ password: "password123" }).expect(200);
    expect((await request(app).get("/api/email-preferences/unsubscribe").query({ token })).status).toBe(404);
  });
});
