import { beforeEach, describe, expect, it } from "vitest";
import { buildMailingApp, createCategory, jobAt, prisma, request, resetDatabase, signUp } from "./helpers.js";

const { app, mail } = buildMailingApp();

beforeEach(async () => {
  await resetDatabase();
  await mail.reset();
});

const day = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
const messagesOf = (cookie: string, path: string) => request(app).get(`/api/${path}/messages`).set("Cookie", cookie);
const send = (cookie: string, path: string, body: string) =>
  request(app).post(`/api/${path}/messages`).set("Cookie", cookie).send({ body });
const unread = async (cookie: string) => (await request(app).get("/api/messages/unread").set("Cookie", cookie)).body.data;

async function booking() {
  const category = await createCategory();
  const provider = await signUp(app, "PROVIDER", "Pat Provider");
  const customer = await signUp(app, "CUSTOMER", "Cam Customer");
  const service = await request(app)
    .post("/api/services")
    .set("Cookie", provider.cookie)
    .send({ name: "Window washing", categoryId: category.id, price: 49.5 });
  const booked = await request(app)
    .post("/api/bookings")
    .set("Cookie", customer.cookie)
    .send({ serviceId: service.body.data.id, scheduledAt: jobAt(2), address: "12 Harbor Lane" });
  expect(booked.status).toBe(201);
  await mail.reset();
  const id = booked.body.data.id as string;
  return { provider, customer, id, path: `bookings/${id}` };
}

async function stay() {
  const host = await signUp(app, "CUSTOMER", "Hana Host");
  const renter = await signUp(app, "CUSTOMER", "Remy Renter");
  await request(app)
    .put("/api/hosting/profile")
    .set("Cookie", host.cookie)
    .send({ about: "I work from home and keep a quiet, tidy flat.", phone: "+1 555 0100" })
    .expect(200);
  const room = await request(app).post("/api/hosting/listings").set("Cookie", host.cookie).send({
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
  const asked = await request(app)
    .post("/api/rentals")
    .set("Cookie", renter.cookie)
    .send({ listingId: room.body.data.id, startDate: day(5), endDate: day(8), message: "Hi! I'm visiting for a conference." });
  expect(asked.status, JSON.stringify(asked.body)).toBe(201);
  await mail.reset();
  const id = asked.body.data.id as string;
  return { host, renter, id, path: `rentals/${id}` };
}

describe("messages on a booking", () => {
  it("lets the two sides talk, emails once per burst and tracks what's unread", async () => {
    const b = await booking();
    const empty = await messagesOf(b.customer.cookie, b.path);
    expect(empty.status).toBe(200);
    expect(empty.body.data).toEqual({ messages: [], canSend: true, closedReason: null });

    const first = await send(b.customer.cookie, b.path, "  Hi! Is street parking OK?  ");
    expect(first.status).toBe(201);
    expect(first.body.data).toMatchObject({ body: "Hi! Is street parking OK?", mine: true, senderName: "Cam Customer", readAt: null });
    await send(b.customer.cookie, b.path, "Also, the gate code is 4321.");

    // Only the first unread message is emailed.
    const toPro = await mail.to(b.provider.email);
    expect(toPro).toHaveLength(1);
    expect(toPro[0].subject).toBe("New message from Cam Customer about Window washing");
    expect(toPro[0].text).toContain("Hi! Is street parking OK?");
    expect(toPro[0].text).toContain(`https://servo.test/bookings/${b.id}`);

    expect(await unread(b.provider.cookie)).toEqual({ total: 2, bookings: { [b.id]: 2 }, stays: {}, byArea: { bookings: 2, stays: 0, hosting: 0 } });
    const seen = await messagesOf(b.provider.cookie, b.path);
    expect(seen.body.data.messages.map((m: { body: string; mine: boolean }) => [m.body, m.mine])).toEqual([
      ["Hi! Is street parking OK?", false],
      ["Also, the gate code is 4321.", false],
    ]);
    // They come back as they were before this read, so the page can tell they were new.
    expect(seen.body.data.messages.every((m: { readAt: string | null }) => m.readAt === null)).toBe(true);
    expect((await unread(b.provider.cookie)).total).toBe(0);
    const again = await messagesOf(b.provider.cookie, b.path);
    expect(again.body.data.messages.every((m: { readAt: string | null }) => m.readAt)).toBe(true);
    // The customer sees they were read.
    const theirs = await messagesOf(b.customer.cookie, b.path);
    expect(theirs.body.data.messages.every((m: { readAt: string | null }) => m.readAt)).toBe(true);

    // Once read, the next message is emailed again.
    await mail.reset();
    await send(b.customer.cookie, b.path, "See you Tuesday!");
    expect(await mail.to(b.provider.email)).toHaveLength(1);

    const reply = await send(b.provider.cookie, b.path, "Parking is fine, see you then.");
    expect(reply.body.data.senderName).toBe("Pat Provider");
    const toCustomer = await mail.to(b.customer.email);
    expect(toCustomer.map((m) => m.subject)).toEqual(["New message from Pat Provider about Window washing"]);
    expect(await unread(b.customer.cookie)).toEqual({ total: 1, bookings: { [b.id]: 1 }, stays: {}, byArea: { bookings: 1, stays: 0, hosting: 0 } });
  });

  it("is only for the two people on the booking", async () => {
    const b = await booking();
    const stranger = await signUp(app, "CUSTOMER", "Sam Stranger");
    expect((await messagesOf(stranger.cookie, b.path)).status).toBe(404);
    expect((await send(stranger.cookie, b.path, "hello")).status).toBe(404);
    expect((await request(app).get(`/api/${b.path}/messages`)).status).toBe(401);
  });

  it("refuses empty and overlong messages", async () => {
    const b = await booking();
    const blank = await send(b.customer.cookie, b.path, "   ");
    expect(blank.status).toBe(400);
    expect(blank.body.message).toBe("Write a message first.");
    const long = await send(b.customer.cookie, b.path, "x".repeat(2001));
    expect(long.status).toBe(400);
    expect(long.body.message).toContain("under 2000 characters");
  });

  it("closes when the booking is declined, but keeps what was said", async () => {
    const b = await booking();
    await send(b.customer.cookie, b.path, "Can you come earlier?");
    await request(app).patch(`/api/bookings/${b.id}`).set("Cookie", b.provider.cookie).send({ action: "reject" }).expect(200);
    const refused = await send(b.customer.cookie, b.path, "Why?");
    expect(refused.status).toBe(409);
    expect(refused.body.message).toBe("This booking was declined, so messages are closed.");
    const thread = (await messagesOf(b.customer.cookie, b.path)).body.data;
    expect(thread).toMatchObject({ canSend: false, closedReason: "This booking was declined, so messages are closed." });
    expect(thread.messages).toHaveLength(1);
  });

  it("stays open for two weeks after the job is completed", async () => {
    const b = await booking();
    const completed = (days: number) =>
      prisma.booking.update({
        where: { id: b.id },
        data: { status: "COMPLETED", updatedAt: new Date(Date.now() - days * 86_400_000) },
      });
    await completed(13);
    expect((await send(b.customer.cookie, b.path, "Thanks again!")).status).toBe(201);
    await completed(15);
    expect((await send(b.customer.cookie, b.path, "One more thing")).status).toBe(409);
  });

  it("closes when the other person deletes their account; their messages show as a deleted user", async () => {
    const b = await booking();
    await send(b.customer.cookie, b.path, "Looking forward to it.");
    await request(app).delete("/api/auth/me").set("Cookie", b.customer.cookie).send({ password: "password123" }).expect(200);
    const thread = (await messagesOf(b.provider.cookie, b.path)).body.data;
    expect(thread.canSend).toBe(false);
    expect(thread.closedReason).toContain("deleted their account");
    expect(thread.messages[0].senderName).toBe("Deleted user");
  });
});

describe("messages on a stay", () => {
  it("works between renter and host, emailing the host's account", async () => {
    const s = await stay();
    expect((await send(s.renter.cookie, s.path, "Is there a desk lamp?")).status).toBe(201);
    const toHost = await mail.to(s.host.email);
    expect(toHost.map((m) => m.subject)).toEqual(["New message from Remy Renter about Bright room by the park"]);
    expect(toHost[0].text).toContain(`https://servo.test/stays/${s.id}`);
    expect(await unread(s.host.cookie)).toEqual({ total: 1, bookings: {}, stays: { [s.id]: 1 }, byArea: { bookings: 0, stays: 0, hosting: 1 } });

    expect((await send(s.host.cookie, s.path, "Yes, and a spare one.")).status).toBe(201);
    expect((await mail.to(s.renter.email)).map((m) => m.subject)).toEqual([
      "New message from Hana Host about Bright room by the park",
    ]);
    expect((await unread(s.renter.cookie)).byArea).toEqual({ bookings: 0, stays: 1, hosting: 0 });
  });

  it("closes when the host declines", async () => {
    const s = await stay();
    await request(app).patch(`/api/rentals/${s.id}`).set("Cookie", s.host.cookie).send({ action: "decline" }).expect(200);
    const refused = await send(s.renter.cookie, s.path, "Any other dates?");
    expect(refused.status).toBe(409);
    expect(refused.body.message).toBe("This stay was declined, so messages are closed.");
  });
});
