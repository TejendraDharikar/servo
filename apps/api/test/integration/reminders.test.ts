import { beforeEach, describe, expect, it } from "vitest";
import { buildMailingApp, createCategory, jobAt, prisma, request, resetDatabase, signUp } from "./helpers.js";
import { SendReminders } from "../../src/application/use-cases/reminders/send-reminders.use-case.js";
import { PrismaReminderRepository } from "../../src/infrastructure/repositories/prisma-reminder.repository.js";
import { PrismaBookingQueryService } from "../../src/infrastructure/repositories/prisma-booking-query.service.js";
import { PrismaRentalQueryService } from "../../src/infrastructure/repositories/prisma-rental-query.service.js";

const { app, mail, notifications } = buildMailingApp();
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** Runs the hourly reminder job as if it were `at` (UTC, the test app's time zone). */
const runAt = (at: Date) =>
  new SendReminders(
    new PrismaReminderRepository(),
    new PrismaBookingQueryService(),
    new PrismaRentalQueryService(),
    notifications,
    "UTC",
    () => at,
  ).execute();
const day = (days: number) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);
const subjects = async (address: string) => (await mail.to(address)).map((m) => m.subject);

beforeEach(async () => {
  await resetDatabase();
  await mail.reset();
});

async function booking(daysAhead = 3) {
  const category = (await prisma.category.findFirst()) ?? (await createCategory());
  const provider = await signUp(app, "PROVIDER", "Pat Provider");
  const customer = await signUp(app, "CUSTOMER", "Cam Customer");
  const service = await request(app)
    .post("/api/services")
    .set("Cookie", provider.cookie)
    .send({ name: "Window washing", categoryId: category.id, price: 40 });
  const scheduledAt = jobAt(daysAhead);
  const booked = await request(app)
    .post("/api/bookings")
    .set("Cookie", customer.cookie)
    .send({ serviceId: service.body.data.id, scheduledAt, address: "12 Harbor Lane" });
  expect(booked.status, JSON.stringify(booked.body)).toBe(201);
  const id = booked.body.data.id as string;
  const act = async (action: string, cookie = provider.cookie) =>
    expect((await request(app).patch(`/api/bookings/${id}`).set("Cookie", cookie).send({ action })).status).toBe(200);
  return { provider, customer, id, scheduledAt: new Date(scheduledAt), act };
}

async function stay(startIn = 5) {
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
    .send({ listingId: room.body.data.id, startDate: day(startIn), endDate: day(startIn + 3) });
  expect(asked.status, JSON.stringify(asked.body)).toBe(201);
  const id = asked.body.data.id as string;
  const act = async (action: string) =>
    expect((await request(app).patch(`/api/rentals/${id}`).set("Cookie", host.cookie).send({ action })).status).toBe(200);
  return { host, renter, id, act };
}

describe("job reminders", () => {
  it("go to the customer and the pro the day before an accepted job, once", async () => {
    const b = await booking();
    await b.act("accept");
    await mail.reset();

    expect(await runAt(new Date(b.scheduledAt.getTime() - 25 * HOUR))).toMatchObject({ jobReminders: 0 });
    expect(await runAt(new Date(b.scheduledAt.getTime() - 23 * HOUR))).toMatchObject({ jobReminders: 1 });
    const [toCustomer] = await mail.to(b.customer.email);
    expect(toCustomer.subject).toMatch(/^Reminder: Window washing on \w{3}, \w{3} \d+ at 10:00 AM$/);
    expect(toCustomer.text).toContain("Pat Provider is coming for your Window washing job.");
    expect(toCustomer.text).toContain("Where: 12 Harbor Lane");
    expect(toCustomer.text).toContain(`https://servo.test/bookings/${b.id}`);
    expect((await subjects(b.provider.email))[0]).toMatch(/^Reminder: Window washing for Cam Customer on /);

    await mail.reset();
    expect(await runAt(new Date(b.scheduledAt.getTime() - 22 * HOUR))).toMatchObject({ jobReminders: 0 });
    expect(await mail.settled()).toEqual([]);
  });

  it("skip requests nobody accepted, cancelled jobs, jobs booked less than a day ahead, and jobs about to start", async () => {
    const pending = await booking();
    const at = new Date(pending.scheduledAt.getTime() - 23 * HOUR);
    expect(await runAt(at)).toMatchObject({ jobReminders: 0 });

    await pending.act("accept");
    await pending.act("cancel", pending.customer.cookie);
    expect(await runAt(at)).toMatchObject({ jobReminders: 0 });

    const lastMinute = await booking();
    await lastMinute.act("accept");
    await prisma.booking.update({
      where: { id: lastMinute.id },
      data: { createdAt: new Date(lastMinute.scheduledAt.getTime() - 12 * HOUR) },
    });
    expect(await runAt(at)).toMatchObject({ jobReminders: 0 });

    const soon = await booking();
    await soon.act("accept");
    expect(await runAt(new Date(soon.scheduledAt.getTime() - 30 * 60 * 1000))).toMatchObject({ jobReminders: 0 });
    expect((await mail.settled()).filter((m) => m.subject.startsWith("Reminder"))).toEqual([]);
  });
});

describe("move-in reminders", () => {
  it("go to the renter and the host from 9:00 the day before, once", async () => {
    const s = await stay(5);
    await s.act("accept");
    await mail.reset();
    const dayBefore = day(4);

    expect(await runAt(new Date(`${dayBefore}T08:30:00Z`))).toMatchObject({ moveInReminders: 0 });
    expect(await runAt(new Date(`${dayBefore}T09:30:00Z`))).toMatchObject({ moveInReminders: 1 });
    const [toRenter] = await mail.to(s.renter.email);
    expect(toRenter.subject).toBe("Moving in tomorrow: Bright room by the park");
    expect(toRenter.text).toContain("Hana Host's phone number are on your stay page");
    expect(await subjects(s.host.email)).toEqual(["Remy Renter moves in tomorrow"]);

    await mail.reset();
    expect(await runAt(new Date(`${dayBefore}T15:00:00Z`))).toMatchObject({ moveInReminders: 0 });
    expect(await mail.settled()).toEqual([]);
  });

  it("skip requests the host hasn't accepted", async () => {
    await stay(5);
    expect(await runAt(new Date(`${day(4)}T10:00:00Z`))).toMatchObject({ moveInReminders: 0 });
  });
});

describe("review reminders", () => {
  it("go once, 3 days after a job, to a customer who hasn't reviewed it, without moving its finish time", async () => {
    const unreviewed = await booking();
    const reviewed = await booking();
    for (const b of [unreviewed, reviewed]) for (const action of ["accept", "start", "complete"]) await b.act(action);
    await request(app)
      .post(`/api/bookings/${reviewed.id}/review`)
      .set("Cookie", reviewed.customer.cookie)
      .send({ rating: 5, comment: "Spotless." })
      .expect(201);
    const finishedAt = (await prisma.booking.findUniqueOrThrow({ where: { id: unreviewed.id } })).updatedAt;
    await mail.reset();

    expect(await runAt(new Date(Date.now() + 2 * DAY))).toMatchObject({ jobReviewNudges: 0 });
    expect(await runAt(new Date(Date.now() + 3 * DAY + HOUR))).toMatchObject({ jobReviewNudges: 1 });
    const [nudge] = await mail.to(unreviewed.customer.email);
    expect(nudge.subject).toBe("How did Pat Provider do?");
    expect(nudge.text).toContain("This is the only reminder we'll send.");
    expect(nudge.text).toContain(`https://servo.test/bookings/${unreviewed.id}#review`);
    expect(await mail.to(reviewed.customer.email)).toEqual([]);

    // The completion time (which closes messages 14 days later) stays put.
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: unreviewed.id } })).updatedAt).toEqual(finishedAt);
    expect(await runAt(new Date(Date.now() + 4 * DAY))).toMatchObject({ jobReviewNudges: 0 });
  });

  it("aren't sent for jobs finished more than a week ago", async () => {
    const b = await booking();
    for (const action of ["accept", "start", "complete"]) await b.act(action);
    expect(await runAt(new Date(Date.now() + 8 * DAY))).toMatchObject({ jobReviewNudges: 0 });
  });

  it("go to whichever side of a stay hasn't reviewed it, with the deadline", async () => {
    const s = await stay(0);
    for (const action of ["accept", "start", "end"]) await s.act(action);
    await request(app)
      .post(`/api/rentals/${s.id}/review`)
      .set("Cookie", s.renter.cookie)
      .send({ rating: 5, comment: "Lovely room." })
      .expect(201);
    await mail.reset();

    expect(await runAt(new Date(Date.now() + 3 * DAY + HOUR))).toMatchObject({ stayReviewNudges: 1 });
    expect(await mail.to(s.renter.email)).toEqual([]);
    const [nudge] = await mail.to(s.host.email);
    expect(nudge.subject).toBe("Still time to review your stay at Bright room by the park");
    expect(nudge.text).toMatch(/You haven't reviewed your stay with Remy Renter yet\. Reviews close on \w{3}, \w{3} \d+ at /);
  });

  it("skip stays both sides have reviewed", async () => {
    const s = await stay(0);
    for (const action of ["accept", "start", "end"]) await s.act(action);
    for (const cookie of [s.renter.cookie, s.host.cookie]) {
      await request(app).post(`/api/rentals/${s.id}/review`).set("Cookie", cookie).send({ rating: 4 }).expect(201);
    }
    expect(await runAt(new Date(Date.now() + 3 * DAY + HOUR))).toMatchObject({ stayReviewNudges: 0 });
  });
});
