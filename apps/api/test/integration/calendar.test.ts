import { beforeEach, describe, expect, it } from "vitest";
import { buildMailingApp, calendarFeedLinks, createCategory, jobAt, prisma, request, resetDatabase, signUp } from "./helpers.js";

const { app, mail } = buildMailingApp();

beforeEach(async () => {
  await resetDatabase();
  await mail.reset();
});

const day = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
const compact = (date: string) => date.replace(/-/g, "");

async function booking() {
  const category = await createCategory();
  const provider = await signUp(app, "PROVIDER", "Pat Provider");
  const customer = await signUp(app, "CUSTOMER", "Cam Customer");
  const service = await request(app)
    .post("/api/services")
    .set("Cookie", provider.cookie)
    .send({ name: "Window washing", categoryId: category.id, price: 49.5, durationMinutes: 90 });
  expect(service.status, JSON.stringify(service.body)).toBe(201);
  const scheduledAt = jobAt(2);
  const booked = await request(app)
    .post("/api/bookings")
    .set("Cookie", customer.cookie)
    .send({ serviceId: service.body.data.id, scheduledAt, address: "12 Harbor Lane, Flat 3" });
  expect(booked.status, JSON.stringify(booked.body)).toBe(201);
  await mail.reset();
  return { provider, customer, scheduledAt, id: booked.body.data.id as string };
}

async function stay() {
  const host = await signUp(app, "CUSTOMER", "Hana Host");
  const renter = await signUp(app, "CUSTOMER", "Remy Renter");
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
    .send({ listingId: room.body.data.id, startDate: day(3), endDate: day(6) });
  expect(asked.status, JSON.stringify(asked.body)).toBe(201);
  await mail.reset();
  return { host, renter, id: asked.body.data.id as string };
}

const bookingAction = (cookie: string, id: string, action: string) =>
  request(app).patch(`/api/bookings/${id}`).set("Cookie", cookie).send({ action });
const stayAction = (cookie: string, id: string, action: string) =>
  request(app).patch(`/api/rentals/${id}`).set("Cookie", cookie).send({ action });
const feed = (cookie: string, action?: "on" | "reset" | "off") =>
  action
    ? request(app).post("/api/calendar/feed").set("Cookie", cookie).send({ action })
    : request(app).get("/api/calendar/feed").set("Cookie", cookie);
const subscribe = (token: string) => request(app).get(`/api/calendar/feed/${token}.ics`);

/** The timestamp form iCalendar uses, e.g. 20261221T100000Z. */
const icsTime = (iso: string) => iso.replace(/[-:]/g, "").replace(/\.\d{3}/, "");

describe("calendar files", () => {
  it("lets both sides of an accepted job download it, and nobody before that", async () => {
    const b = await booking();
    const download = (cookie: string) => request(app).get(`/api/calendar/bookings/${b.id}.ics`).set("Cookie", cookie);

    expect((await download(b.customer.cookie)).status).toBe(409);
    expect((await bookingAction(b.provider.cookie, b.id, "accept")).status).toBe(200);

    const forCustomer = await download(b.customer.cookie);
    expect(forCustomer.status).toBe(200);
    expect(forCustomer.headers["content-type"]).toContain("text/calendar");
    expect(forCustomer.headers["content-disposition"]).toContain('attachment; filename="servo-booking.ics"');
    expect(forCustomer.text).toContain(`DTSTART:${icsTime(b.scheduledAt)}`);
    expect(forCustomer.text).toContain(`DTEND:${icsTime(new Date(Date.parse(b.scheduledAt) + 90 * 60_000).toISOString())}`);
    expect(forCustomer.text).toContain("SUMMARY:Window washing with Pat Provider");
    expect(forCustomer.text).toContain("LOCATION:12 Harbor Lane\\, Flat 3");
    expect(forCustomer.text).toContain(`URL:https://servo.test/bookings/${b.id}`);

    const forPro = await download(b.provider.cookie);
    expect(forPro.status).toBe(200);
    expect(forPro.text).toContain("SUMMARY:Window washing for Cam Customer");

    const stranger = await signUp(app, "CUSTOMER", "Sam Stranger");
    expect((await download(stranger.cookie)).status).toBe(404);
    expect((await request(app).get(`/api/calendar/bookings/${b.id}.ics`)).status).toBe(401);
  });

  it("emails the customer the calendar file when the pro accepts", async () => {
    const b = await booking();
    expect((await bookingAction(b.provider.cookie, b.id, "accept")).status).toBe(200);
    const [email] = await mail.to(b.customer.email);
    expect(email.attachments?.map((a) => a.filename)).toEqual(["servo-booking.ics"]);
    expect(email.attachments?.[0].content).toContain(`UID:booking-${b.id}@servo`);
  });

  it("gives an accepted stay as whole days, with the address, and emails it to the renter", async () => {
    const s = await stay();
    const download = (cookie: string) => request(app).get(`/api/calendar/stays/${s.id}.ics`).set("Cookie", cookie);
    expect((await download(s.renter.cookie)).status).toBe(409);
    expect((await stayAction(s.host.cookie, s.id, "accept")).status).toBe(200);

    const forRenter = await download(s.renter.cookie);
    expect(forRenter.status).toBe(200);
    expect(forRenter.text).toContain(`DTSTART;VALUE=DATE:${compact(day(3))}`);
    expect(forRenter.text).toContain(`DTEND;VALUE=DATE:${compact(day(7))}`);
    expect(forRenter.text).toContain("SUMMARY:Stay: Bright room by the park");
    expect(forRenter.text).toContain("LOCATION:14 Linden Court\\, Flat 2");
    const forHost = await download(s.host.cookie);
    expect(forHost.text).toContain("SUMMARY:Remy Renter staying: Bright room by the park");

    const [email] = await mail.to(s.renter.email);
    expect(email.attachments?.map((a) => a.filename)).toEqual(["servo-stay.ics"]);
  });
});

describe("calendar feed", () => {
  it("starts off, and once on lists the person's accepted jobs and stays", async () => {
    const b = await booking();
    expect((await feed(b.provider.cookie)).body.data).toEqual({ token: null });

    const on = await feed(b.provider.cookie, "on");
    expect(on.status).toBe(200);
    const token = on.body.data.token as string;
    const proUser = await prisma.user.findUniqueOrThrow({ where: { email: b.provider.email } });
    expect(calendarFeedLinks.read(token)?.userId).toBe(proUser.id);
    expect((await feed(b.provider.cookie)).body.data).toEqual({ token });
    expect((await feed(b.provider.cookie, "on")).body.data).toEqual({ token }); // same link again

    // Only accepted work: the request isn't in it yet.
    let cal = await subscribe(token);
    expect(cal.status).toBe(200);
    expect(cal.headers["content-type"]).toContain("text/calendar");
    expect(cal.headers["cache-control"]).toBe("private, max-age=300");
    expect(cal.text).toContain("X-WR-CALNAME:Servo");
    expect(cal.text).not.toContain("BEGIN:VEVENT");

    expect((await bookingAction(b.provider.cookie, b.id, "accept")).status).toBe(200);
    cal = await subscribe(token);
    expect(cal.text).toContain(`UID:booking-${b.id}@servo`);
    expect(cal.text).toContain("SUMMARY:Window washing for Cam Customer");

    // The pro's stays are in the same feed.
    const s = await stay();
    await prisma.rentalRequest.update({ where: { id: s.id }, data: { renterId: proUser.id } });
    expect((await stayAction(s.host.cookie, s.id, "accept")).status).toBe(200);
    cal = await subscribe(token);
    expect(cal.text).toContain(`UID:stay-${s.id}@servo`);

    // Cancelled work drops out.
    expect((await bookingAction(b.provider.cookie, b.id, "cancel")).status).toBe(200);
    cal = await subscribe(token);
    expect(cal.text).not.toContain(`UID:booking-${b.id}@servo`);
  });

  it("shows the customer's side to the customer", async () => {
    const b = await booking();
    expect((await bookingAction(b.provider.cookie, b.id, "accept")).status).toBe(200);
    const token = (await feed(b.customer.cookie, "on")).body.data.token as string;
    expect((await subscribe(token)).text).toContain("SUMMARY:Window washing with Pat Provider");

    // Finished work stays in the calendar.
    for (const action of ["start", "complete"]) {
      expect((await bookingAction(b.provider.cookie, b.id, action)).status).toBe(200);
    }
    expect((await subscribe(token)).text).toContain(`UID:booking-${b.id}@servo`);
    expect((await request(app).get(`/api/calendar/bookings/${b.id}.ics`).set("Cookie", b.customer.cookie)).status).toBe(409);
  });

  it("stops the old link on reset and every link when turned off", async () => {
    const { cookie } = await signUp(app, "PROVIDER", "Pat Provider");
    const first = (await feed(cookie, "on")).body.data.token as string;
    const second = (await feed(cookie, "reset")).body.data.token as string;
    expect(second).not.toBe(first);
    expect((await subscribe(first)).status).toBe(404);
    expect((await subscribe(second)).status).toBe(200);

    const off = await feed(cookie, "off");
    expect(off.body.data).toEqual({ token: null });
    expect((await subscribe(second)).status).toBe(404);

    // Turning it on again makes a new link; the old ones stay dead.
    const third = (await feed(cookie, "on")).body.data.token as string;
    expect([first, second]).not.toContain(third);
    expect((await subscribe(second)).status).toBe(404);
    expect((await subscribe(third)).status).toBe(200);
  });

  it("refuses made-up links and deleted accounts, and needs a sign-in to change", async () => {
    const bad = await subscribe("nonsense");
    expect(bad.status).toBe(404);
    expect(bad.body.message).toBe("This calendar link doesn't work any more. Get the current one from your account settings on Servo.");
    expect((await request(app).get("/api/calendar/feed")).status).toBe(401);
    expect((await request(app).post("/api/calendar/feed").send({ action: "on" })).status).toBe(401);

    const account = await signUp(app, "CUSTOMER");
    expect((await feed(account.cookie, "sideways" as "on")).status).toBe(400);
    const token = (await feed(account.cookie, "on")).body.data.token as string;
    await prisma.user.update({ where: { email: account.email }, data: { deletedAt: new Date() } });
    expect((await subscribe(token)).status).toBe(404);
  });
});
