import { beforeEach, describe, expect, it } from "vitest";
import { buildMailingApp, createCategory, jobAt, prisma, request, resetDatabase, signUp } from "./helpers.js";
import { SendReminders } from "../../src/application/use-cases/reminders/send-reminders.use-case.js";
import { PrismaReminderRepository } from "../../src/infrastructure/repositories/prisma-reminder.repository.js";
import { PrismaBookingQueryService } from "../../src/infrastructure/repositories/prisma-booking-query.service.js";
import { PrismaRentalQueryService } from "../../src/infrastructure/repositories/prisma-rental-query.service.js";

const { app, mail, notifications } = buildMailingApp();
const HOUR = 60 * 60 * 1000;

beforeEach(async () => {
  await resetDatabase();
  await mail.reset();
});

/** A provider with a 2-hour service, a customer, and a booking `days` ahead at 10:00 UTC. */
async function setUp(days = 3) {
  const category = await createCategory();
  const provider = await signUp(app, "PROVIDER", "Pat Provider");
  const customer = await signUp(app, "CUSTOMER", "Cam Customer");
  const service = await request(app)
    .post("/api/services")
    .set("Cookie", provider.cookie)
    .send({ name: "Window washing", categoryId: category.id, price: 50, durationMinutes: 120 });
  expect(service.status).toBe(201);
  const book = async (scheduledAt: string, who = customer) => {
    const res = await request(app)
      .post("/api/bookings")
      .set("Cookie", who.cookie)
      .send({ serviceId: service.body.data.id, scheduledAt, address: "12 Harbor Lane" });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body.data.id as string;
  };
  const id = await book(jobAt(days));
  return { provider, customer, serviceId: service.body.data.id as string, id, book };
}

type Ctx = Awaited<ReturnType<typeof setUp>>;
type Side = { cookie: string };

const get = (who: Side, id: string) => request(app).get(`/api/bookings/${id}`).set("Cookie", who.cookie);
const act = (who: Side, id: string, action: string) =>
  request(app).patch(`/api/bookings/${id}`).set("Cookie", who.cookie).send({ action });
const askFor = (who: Side, id: string, scheduledAt: string) =>
  request(app).post(`/api/bookings/${id}/time-change`).set("Cookie", who.cookie).send({ scheduledAt });
const answer = (who: Side, id: string, action: string) =>
  request(app).patch(`/api/bookings/${id}/time-change`).set("Cookie", who.cookie).send({ action });
const timesOn = (who: Side, id: string, date: string) =>
  request(app).get(`/api/bookings/${id}/availability`).query({ date }).set("Cookie", who.cookie);

describe("a customer moving a request the provider hasn't answered", () => {
  it("changes its time at once and emails the provider", async () => {
    const ctx = await setUp();
    await mail.reset();
    const moved = await askFor(ctx.customer, ctx.id, jobAt(4, 14));
    expect(moved.status, JSON.stringify(moved.body)).toBe(200);
    expect(moved.body.message).toBe("Time changed.");
    expect(moved.body.data).toMatchObject({ status: "PENDING", scheduledAt: jobAt(4, 14), timeChange: null });
    expect(moved.body.data.moves).toEqual([expect.objectContaining({ from: jobAt(3), to: jobAt(4, 14), by: "customer" })]);

    const [email] = await mail.to(ctx.provider.email);
    expect(email.subject).toBe("Cam Customer changed the time of a request: Window washing");
    expect(email.text).toContain("still waiting for you to accept or decline");
    expect(await mail.to(ctx.customer.email)).toEqual([]);
  });
});

describe("asking for a new time on an accepted job", () => {
  it("keeps the time until the provider accepts, then moves it and sends the customer a new calendar file", async () => {
    const ctx = await setUp();
    expect((await act(ctx.provider, ctx.id, "accept")).status).toBe(200);
    await prisma.booking.update({ where: { id: ctx.id }, data: { reminderSentAt: new Date() } });
    await mail.reset();

    const asked = await askFor(ctx.customer, ctx.id, jobAt(4, 14));
    expect(asked.status, JSON.stringify(asked.body)).toBe(200);
    expect(asked.body.message).toBe("New time asked for.");
    expect(asked.body.data).toMatchObject({
      status: "ACCEPTED",
      scheduledAt: jobAt(3),
      timeChange: { fromAt: jobAt(3), toAt: jobAt(4, 14), proposedBy: "customer", stillPossible: true },
      timeChangeActions: ["withdraw"],
    });
    const [request_] = await mail.to(ctx.provider.email);
    expect(request_.subject).toBe("Cam Customer asked for a new time: Window washing");

    const forProvider = await get(ctx.provider, ctx.id);
    expect(forProvider.body.data).toMatchObject({ timeChangeActions: ["accept", "decline"], canChangeTime: false });

    await mail.reset();
    const accepted = await answer(ctx.provider, ctx.id, "accept");
    expect(accepted.status, JSON.stringify(accepted.body)).toBe(200);
    expect(accepted.body.data).toMatchObject({ status: "ACCEPTED", scheduledAt: jobAt(4, 14), timeChange: null });
    expect(accepted.body.data.moves).toHaveLength(1);

    const row = await prisma.booking.findUniqueOrThrow({ where: { id: ctx.id } });
    expect(row.reminderSentAt).toBeNull();

    const [email] = await mail.to(ctx.customer.email);
    expect(email.subject).toBe("Pat Provider accepted the new time: Window washing");
    expect(email.attachments?.[0].content).toContain(`UID:booking-${ctx.id}@servo`);
    expect(email.attachments?.[0].content).toContain(`DTSTART:${jobAt(4, 14).replace(/[-:]/g, "").slice(0, 15)}Z`);
  });

  it("can be declined, which emails the one who asked, and withdrawn", async () => {
    const ctx = await setUp();
    await act(ctx.provider, ctx.id, "accept");
    expect((await askFor(ctx.provider, ctx.id, jobAt(4, 14))).status).toBe(200);
    await mail.reset();

    const declined = await answer(ctx.customer, ctx.id, "decline");
    expect(declined.body).toMatchObject({ message: "New time declined.", data: { scheduledAt: jobAt(3), timeChange: null } });
    expect((await mail.to(ctx.provider.email))[0].subject).toBe("Cam Customer can't make the new time: Window washing");

    await askFor(ctx.provider, ctx.id, jobAt(4, 15));
    expect((await answer(ctx.customer, ctx.id, "withdraw")).status).toBe(403);
    expect((await answer(ctx.provider, ctx.id, "withdraw")).body.data.timeChange).toBeNull();
    expect((await answer(ctx.provider, ctx.id, "withdraw")).status).toBe(409);
  });

  it("is only for the two sides of the booking", async () => {
    const ctx = await setUp();
    const stranger = await signUp(app, "CUSTOMER");
    expect((await askFor(stranger, ctx.id, jobAt(4, 14))).status).toBe(404);
    expect((await timesOn(stranger, ctx.id, jobAt(4).slice(0, 10))).status).toBe(404);
    expect((await answer(stranger, ctx.id, "accept")).status).toBe(404);
  });

  it("closes when the booking is cancelled", async () => {
    const ctx = await setUp();
    await act(ctx.provider, ctx.id, "accept");
    await askFor(ctx.customer, ctx.id, jobAt(4, 14));
    await act(ctx.provider, ctx.id, "cancel");
    expect((await get(ctx.customer, ctx.id)).body.data).toMatchObject({ timeChange: null, canChangeTime: false });
    expect((await answer(ctx.provider, ctx.id, "accept")).status).toBe(409);
    const statuses = await prisma.bookingTimeChange.findMany({ select: { status: true } });
    expect(statuses).toEqual([{ status: "EXPIRED" }]);
  });
});

describe("a provider offering another time for a request", () => {
  it("confirms the booking when the customer accepts it", async () => {
    const ctx = await setUp();
    const offered = await askFor(ctx.provider, ctx.id, jobAt(4, 14));
    expect(offered.body.data).toMatchObject({ status: "PENDING", timeChange: { proposedBy: "provider" } });
    expect((await askFor(ctx.customer, ctx.id, jobAt(4, 16))).status).toBe(409);

    await mail.reset();
    const accepted = await answer(ctx.customer, ctx.id, "accept");
    expect(accepted.body.data).toMatchObject({ status: "ACCEPTED", scheduledAt: jobAt(4, 14) });
    const [email] = await mail.to(ctx.provider.email);
    expect(email.subject).toBe("Cam Customer accepted the new time: Window washing");
    expect(email.text).toContain("The booking is confirmed.");
  });
});

describe("the times offered", () => {
  it("are the booking's own length, counting its own time as free but not offering its current start", async () => {
    const ctx = await setUp();
    await act(ctx.provider, ctx.id, "accept");
    const res = await timesOn(ctx.customer, ctx.id, jobAt(3).slice(0, 10));
    expect(res.status).toBe(200);
    expect(res.body.data.durationMinutes).toBe(120);
    expect(res.body.data.slots).toContain(jobAt(3, 9));
    expect(res.body.data.slots).toContain(jobAt(3, 11));
    expect(res.body.data.slots).not.toContain(jobAt(3));

    // Another accepted job blocks its own time, as for a new booking.
    const other = await ctx.book(jobAt(3, 14));
    await act(ctx.provider, other, "accept");
    const after = await timesOn(ctx.customer, ctx.id, jobAt(3).slice(0, 10));
    expect(after.body.data.slots).not.toContain(jobAt(3, 13));
    expect((await askFor(ctx.customer, ctx.id, jobAt(3, 13))).status).toBe(409);
  });

  it("aren't offered once the job has started", async () => {
    const ctx = await setUp();
    await act(ctx.provider, ctx.id, "accept");
    await act(ctx.provider, ctx.id, "start");
    expect((await timesOn(ctx.customer, ctx.id, jobAt(4).slice(0, 10))).status).toBe(409);
    expect((await askFor(ctx.customer, ctx.id, jobAt(4, 14))).status).toBe(409);
  });
});

describe("two answers at once", () => {
  it("never give the provider two jobs at the same time", async () => {
    const ctx = await setUp();
    await act(ctx.provider, ctx.id, "accept");
    const rival = await ctx.book(jobAt(4, 14));
    await askFor(ctx.customer, ctx.id, jobAt(4, 14));

    const [move, accept] = await Promise.all([answer(ctx.provider, ctx.id, "accept"), act(ctx.provider, rival, "accept")]);
    expect([move.status, accept.status].sort()).toEqual([200, 409]);
    const held = await prisma.booking.findMany({ where: { status: "ACCEPTED", scheduledAt: new Date(jobAt(4, 14)) } });
    expect(held).toHaveLength(1);
  });

  it("let only one of two requests for a new time stay open", async () => {
    const ctx = await setUp();
    await act(ctx.provider, ctx.id, "accept");
    const results = await Promise.all([askFor(ctx.customer, ctx.id, jobAt(4, 14)), askFor(ctx.provider, ctx.id, jobAt(5, 14))]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await prisma.bookingTimeChange.count({ where: { status: "PROPOSED" } })).toBe(1);
  });
});

describe("the day-before reminder", () => {
  const runAt = (at: Date) =>
    new SendReminders(
      new PrismaReminderRepository(),
      new PrismaBookingQueryService(),
      new PrismaRentalQueryService(),
      notifications,
      "UTC",
      () => at,
    ).execute();

  it("goes again for the new time, unless that was agreed less than a day ahead", async () => {
    const ctx = await setUp(5);
    await act(ctx.provider, ctx.id, "accept");
    await prisma.booking.update({ where: { id: ctx.id }, data: { createdAt: new Date(Date.now() - 48 * HOUR) } });
    await askFor(ctx.customer, ctx.id, jobAt(3));
    await answer(ctx.provider, ctx.id, "accept");
    const newStart = new Date(jobAt(3)).getTime();
    expect(await runAt(new Date(newStart - 23 * HOUR))).toMatchObject({ jobReminders: 1 });

    const late = await ctx.book(jobAt(6));
    await act(ctx.provider, late, "accept");
    await prisma.booking.update({ where: { id: late }, data: { createdAt: new Date(Date.now() - 48 * HOUR) } });
    await askFor(ctx.customer, late, jobAt(4));
    await answer(ctx.provider, late, "accept");
    // As if the move had been agreed 12 hours before the new time.
    const lateStart = new Date(jobAt(4)).getTime();
    await prisma.bookingTimeChange.updateMany({ where: { bookingId: late }, data: { decidedAt: new Date(lateStart - 12 * HOUR) } });
    expect(await runAt(new Date(lateStart - 11 * HOUR))).toMatchObject({ jobReminders: 0 });
  });
});
