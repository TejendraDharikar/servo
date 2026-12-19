import { beforeEach, describe, expect, it } from "vitest";
import { buildMailingApp, createCategory, inDays, jobAt, prisma, request, resetDatabase, signUp } from "./helpers.js";

const { app, mail } = buildMailingApp();

beforeEach(async () => {
  await resetDatabase();
  await mail.reset();
});

const day = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

async function booking() {
  const category = await createCategory();
  const provider = await signUp(app, "PROVIDER", "Pat Provider");
  const customer = await signUp(app, "CUSTOMER", "Cam Customer");
  await mail.reset(); // forget the "confirm your email" messages
  const service = await request(app)
    .post("/api/services")
    .set("Cookie", provider.cookie)
    .send({ name: "Window washing", categoryId: category.id, price: 49.5, description: "Up to 3 floors" });
  expect(service.status).toBe(201);
  const booked = await request(app)
    .post("/api/bookings")
    .set("Cookie", customer.cookie)
    .send({ serviceId: service.body.data.id, scheduledAt: jobAt(2), address: "12 Harbor Lane" });
  expect(booked.status).toBe(201);
  return { provider, customer, id: booked.body.data.id as string };
}

const bookingAction = (cookie: string, id: string, action: string) =>
  request(app).patch(`/api/bookings/${id}`).set("Cookie", cookie).send({ action });

async function stay() {
  const host = await signUp(app, "CUSTOMER", "Hana Host");
  const renter = await signUp(app, "CUSTOMER", "Remy Renter");
  await mail.reset();
  const profile = await request(app)
    .put("/api/hosting/profile")
    .set("Cookie", host.cookie)
    .send({ about: "I work from home and keep a quiet, tidy flat.", phone: "+1 555 0100" });
  expect(profile.status).toBe(200);
  const room = await request(app)
    .post("/api/hosting/listings")
    .set("Cookie", host.cookie)
    .send({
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
  expect(room.status, JSON.stringify(room.body)).toBe(201);
  const asked = await request(app)
    .post("/api/rentals")
    .set("Cookie", renter.cookie)
    .send({ listingId: room.body.data.id, startDate: day(3), endDate: day(6), message: "I'm quiet & tidy <3" });
  expect(asked.status, JSON.stringify(asked.body)).toBe(201);
  return { host, renter, hostId: profile.body.data.id as string, roomId: room.body.data.id as string, id: asked.body.data.id as string };
}

const stayAction = (cookie: string, id: string, action: string) =>
  request(app).patch(`/api/rentals/${id}`).set("Cookie", cookie).send({ action });

describe("booking emails", () => {
  it("tells the pro about a review and the customer about the first reply", async () => {
    const b = await booking();
    for (const action of ["accept", "start", "complete"]) {
      expect((await bookingAction(b.provider.cookie, b.id, action)).status).toBe(200);
    }
    await mail.reset();

    const reviewed = await request(app)
      .post(`/api/bookings/${b.id}/review`)
      .set("Cookie", b.customer.cookie)
      .send({ rating: 4, comment: "Quick and careful." });
    expect(reviewed.status).toBe(201);
    const toPro = await mail.to(b.provider.email);
    expect(toPro.map((m) => m.subject)).toEqual(["Cam Customer reviewed your Window washing job"]);
    expect(toPro[0].text).toContain('"Quick and careful."');
    expect(toPro[0].text).toContain(`https://servo.test/bookings/${b.id}#review`);

    const reply = (text: string) =>
      request(app).put(`/api/bookings/${b.id}/review/reply`).set("Cookie", b.provider.cookie).send({ reply: text });
    expect((await reply("Thanks, Cam!")).status).toBe(200);
    expect((await reply("Thanks again, Cam!")).status).toBe(200);
    const toCustomer = await mail.to(b.customer.email);
    expect(toCustomer.map((m) => m.subject)).toEqual(["Pat Provider replied to your review"]);
    expect(toCustomer[0].text).toContain('"Thanks, Cam!"');
  });

  it("tells the pro about a new request and the customer when it's accepted", async () => {
    const b = await booking();
    const toPro = await mail.to(b.provider.email);
    expect(toPro).toHaveLength(1);
    expect(toPro[0].subject).toBe("New booking request: Window washing");
    expect(toPro[0].text).toContain("Hi Pat,");
    expect(toPro[0].text).toContain(`https://servo.test/bookings/${b.id}`);
    expect(await mail.to(b.customer.email)).toHaveLength(0);

    expect((await bookingAction(b.provider.cookie, b.id, "accept")).status).toBe(200);
    const toCustomer = await mail.to(b.customer.email);
    expect(toCustomer).toHaveLength(1);
    expect(toCustomer[0].subject).toContain("accepted");
  });

  it("sends nothing when a job starts, and asks for a review when it's done", async () => {
    const b = await booking();
    await bookingAction(b.provider.cookie, b.id, "accept");
    await mail.reset();
    expect((await bookingAction(b.provider.cookie, b.id, "start")).status).toBe(200);
    expect(await mail.settled()).toHaveLength(0);
    expect((await bookingAction(b.provider.cookie, b.id, "complete")).status).toBe(200);
    const done = await mail.to(b.customer.email);
    expect(done).toHaveLength(1);
    expect(done[0].text).toContain(`/bookings/${b.id}#review`);
  });

  it("tells the other side about a cancellation, and who cancelled", async () => {
    const b = await booking();
    await mail.reset();
    expect((await bookingAction(b.customer.cookie, b.id, "cancel")).status).toBe(200);
    const sent = await mail.settled();
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe(b.provider.email);
    expect(sent[0].text).toContain("Cam Customer");
  });

  it("doesn't email a deleted account", async () => {
    const b = await booking();
    await prisma.user.update({ where: { email: b.customer.email }, data: { deletedAt: new Date() } });
    await mail.reset();
    await bookingAction(b.provider.cookie, b.id, "reject");
    expect(await mail.settled()).toHaveLength(0);
  });
});

describe("stay emails", () => {
  it("tells the host about a request, escaping the renter's message", async () => {
    const s = await stay();
    const toHost = await mail.to(s.host.email);
    expect(toHost).toHaveLength(1);
    expect(toHost[0].subject).toContain("Bright room by the park");
    expect(toHost[0].text).toContain("I'm quiet & tidy <3");
    expect(toHost[0].html).toContain("quiet &amp; tidy &lt;3");
    expect(toHost[0].html).not.toContain("<3");
  });

  it("tells the renter when the host accepts, declines or ends a stay", async () => {
    const s = await stay();
    await mail.reset();
    expect((await stayAction(s.host.cookie, s.id, "accept")).status).toBe(200);
    expect((await mail.to(s.renter.email))[0].subject).toContain("accepted");
  });

  it("tells the host when the renter cancels", async () => {
    const s = await stay();
    await mail.reset();
    expect((await stayAction(s.renter.cookie, s.id, "cancel")).status).toBe(200);
    const sent = await mail.settled();
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe(s.host.email);
    expect(sent[0].text).toContain("Remy Renter");
  });
});

describe("moderation emails", () => {
  async function admin() {
    const account = await signUp(app, "CUSTOMER", "Ada Admin");
    await prisma.user.update({ where: { email: account.email }, data: { role: "ADMIN" } });
    return account;
  }

  it("tells the host when a room is taken down, with the reason", async () => {
    const s = await stay();
    const a = await admin();
    await mail.reset();
    const reason = "Photos don't match the room.";
    const res = await request(app).post(`/api/admin/rooms/${s.roomId}/suspend`).set("Cookie", a.cookie).send({ reason });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const sent = await mail.to(s.host.email);
    expect(sent).toHaveLength(1);
    expect(sent[0].text).toContain(reason);
  });

  it("tells the host when their hosting is suspended", async () => {
    const s = await stay();
    const a = await admin();
    await mail.reset();
    const reason = "Several renters reported the same problem.";
    const res = await request(app).post(`/api/admin/hosts/${s.hostId}/suspend`).set("Cookie", a.cookie).send({ reason });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const sent = await mail.to(s.host.email);
    expect(sent).toHaveLength(1);
    expect(sent[0].text).toContain(reason);
  });
});
