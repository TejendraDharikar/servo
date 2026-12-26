import { beforeEach, describe, expect, it } from "vitest";
import { buildMailingApp, createCategory, jobAt, prisma, request, resetDatabase, signUp } from "./helpers.js";
import { SendReminders } from "../../src/application/use-cases/reminders/send-reminders.use-case.js";
import { PrismaReminderRepository } from "../../src/infrastructure/repositories/prisma-reminder.repository.js";
import { PrismaBookingQueryService } from "../../src/infrastructure/repositories/prisma-booking-query.service.js";
import { PrismaRentalQueryService } from "../../src/infrastructure/repositories/prisma-rental-query.service.js";

const { app, mail, notifications } = buildMailingApp();
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

beforeEach(async () => {
  await resetDatabase();
  await mail.reset();
});

type Side = { cookie: string; email: string };

/** A provider with a service, and a customer. */
async function setUp() {
  const category = await createCategory();
  const provider = await signUp(app, "PROVIDER", "Pat Provider");
  const customer = await signUp(app, "CUSTOMER", "Cam Customer");
  const service = await request(app)
    .post("/api/services")
    .set("Cookie", provider.cookie)
    .send({ name: "Window washing", categoryId: category.id, price: 50, durationMinutes: 60 });
  expect(service.status).toBe(201);
  /** An accepted job whose start time was `ago` milliseconds ago (negative: still to come). */
  const acceptedJob = async (ago: number, day = 2) => {
    const booked = await request(app)
      .post("/api/bookings")
      .set("Cookie", customer.cookie)
      .send({ serviceId: service.body.data.id, scheduledAt: jobAt(day), address: "12 Harbor Lane" });
    expect(booked.status, JSON.stringify(booked.body)).toBe(201);
    const id = booked.body.data.id as string;
    expect((await act(provider, id, "accept")).status).toBe(200);
    await prisma.booking.update({ where: { id }, data: { scheduledAt: new Date(Date.now() - ago) } });
    return id;
  };
  return { provider, customer, providerId: service.body.data.provider.id as string, acceptedJob };
}

const act = (who: Side, id: string, action: string, reason?: string) =>
  request(app).patch(`/api/bookings/${id}`).set("Cookie", who.cookie).send({ action, reason });
const dispute = (who: Side, id: string, note?: string) =>
  request(app).post(`/api/bookings/${id}/no-show-dispute`).set("Cookie", who.cookie).send({ note });
const get = (who: Side, id: string) => request(app).get(`/api/bookings/${id}`).set("Cookie", who.cookie);
const profile = async (providerId: string) => (await request(app).get(`/api/providers/${providerId}`)).body.data;

describe("reporting a no-show", () => {
  it("opens 30 minutes after the start time; the job can't be cancelled once its time has passed", async () => {
    const ctx = await setUp();
    const id = await ctx.acceptedJob(10 * MINUTE);
    const view = (await get(ctx.provider, id)).body.data;
    expect(view.allowedActions).toEqual(["start"]);
    expect(new Date(view.noShowReport.opensAt).getTime()).toBe(new Date(view.scheduledAt).getTime() + 30 * MINUTE);
    expect((await get(ctx.customer, id)).body.data.allowedActions).toEqual([]);

    const early = await act(ctx.customer, id, "no-show");
    expect(early.status).toBe(409);
    expect(early.body.message).toBe("You can report a no-show from 30 minutes after the start time.");
    const cancel = await act(ctx.customer, id, "cancel", "Changed my mind");
    expect(cancel.status).toBe(409);
    expect(cancel.body.message).toMatch(/start time has passed, so it can't be cancelled/);
  });

  it("by the provider closes the booking, tells the customer, and counts for the customer, shown to providers only", async () => {
    const ctx = await setUp();
    const id = await ctx.acceptedJob(2 * HOUR);
    expect((await get(ctx.provider, id)).body.data.allowedActions).toEqual(["start", "no-show"]);
    expect((await get(ctx.customer, id)).body.data.allowedActions).toEqual(["no-show"]);
    await mail.reset();

    const reported = await act(ctx.provider, id, "no-show", "Rang the bell for 20 minutes.");
    expect(reported.status, JSON.stringify(reported.body)).toBe(200);
    expect(reported.body.message).toBe("No-show reported.");
    expect(reported.body.data).toMatchObject({
      status: "NO_SHOW",
      allowedActions: [],
      noShowReport: null,
      noShow: { reportedBy: "provider", note: "Rang the bell for 20 minutes.", disputedAt: null, disputeNote: null },
      canDisputeNoShow: false,
      customerNoShows: { total: 1, disputed: 0 },
    });

    const [email] = await mail.to(ctx.customer.email);
    expect(email.subject).toBe("Pat Provider reported that you didn't turn up: Window washing");
    expect(email.text).toContain('What they said: "Rang the bell for 20 minutes."');
    expect(email.text).toContain("you can dispute it from the booking until");

    const asCustomer = (await get(ctx.customer, id)).body.data;
    expect(asCustomer).toMatchObject({ canDisputeNoShow: true, customerNoShows: null });
    const past = await request(app).get("/api/bookings").query({ scope: "past" }).set("Cookie", ctx.customer.cookie);
    expect(past.body.data.items.map((b: { id: string }) => b.id)).toEqual([id]);
    // The provider's own record is clean: this was about the customer.
    expect((await profile(ctx.providerId)).noShows).toEqual({ total: 0, disputed: 0 });
  });

  it("can only be made once, and not for a job that was started", async () => {
    const ctx = await setUp();
    const id = await ctx.acceptedJob(2 * HOUR);
    expect((await act(ctx.customer, id, "no-show")).status).toBe(200);
    expect((await act(ctx.provider, id, "no-show")).status).toBe(409);

    const started = await ctx.acceptedJob(2 * HOUR, 3);
    expect((await act(ctx.provider, started, "start")).status).toBe(200);
    expect((await act(ctx.customer, started, "no-show")).status).toBe(409);
  });

  it("closes 7 days after the job", async () => {
    const ctx = await setUp();
    const id = await ctx.acceptedJob(8 * DAY);
    expect((await get(ctx.customer, id)).body.data.allowedActions).toEqual([]);
    const late = await act(ctx.customer, id, "no-show");
    expect(late.status).toBe(409);
    expect(late.body.message).toMatch(/up to 7 days after the job/);
  });

  it("keeps messages open for two weeks after the report", async () => {
    const ctx = await setUp();
    const id = await ctx.acceptedJob(2 * HOUR);
    await act(ctx.provider, id, "no-show");
    const send = (who: Side) =>
      request(app).post(`/api/bookings/${id}/messages`).set("Cookie", who.cookie).send({ body: "I was there at ten." });
    expect((await send(ctx.customer)).status).toBe(201);
    await prisma.booking.update({ where: { id }, data: { noShowReportedAt: new Date(Date.now() - 15 * DAY) } });
    const closed = await send(ctx.customer);
    expect(closed.status).toBe(409);
    expect(closed.body.message).toBe("Messages close 14 days after a no-show is reported.");
  });
});

describe("disputing a report", () => {
  it("is for the side reported, once, with a note; the reporter is told and the counts say so", async () => {
    const ctx = await setUp();
    const id = await ctx.acceptedJob(3 * HOUR);
    await act(ctx.customer, id, "no-show");
    expect((await profile(ctx.providerId)).noShows).toEqual({ total: 1, disputed: 0 });
    await mail.reset();

    expect((await dispute(ctx.customer, id, "They didn't come")).status).toBe(403);
    const empty = await dispute(ctx.provider, id, "   ");
    expect(empty.status).toBe(400);

    const disputed = await dispute(ctx.provider, id, "I was there at 10 and rang twice.");
    expect(disputed.status, JSON.stringify(disputed.body)).toBe(200);
    expect(disputed.body.message).toBe("Dispute sent.");
    expect(disputed.body.data).toMatchObject({
      canDisputeNoShow: false,
      noShow: { reportedBy: "customer", disputeNote: "I was there at 10 and rang twice." },
    });
    expect(disputed.body.data.noShow.disputedAt).not.toBeNull();
    expect((await dispute(ctx.provider, id, "Again")).status).toBe(409);

    const [email] = await mail.to(ctx.customer.email);
    expect(email.subject).toBe("Pat Provider disputed your no-show report: Window washing");
    expect(email.text).toContain('What they said: "I was there at 10 and rang twice."');
    expect((await profile(ctx.providerId)).noShows).toEqual({ total: 1, disputed: 1 });
  });

  it("closes 7 days after the report", async () => {
    const ctx = await setUp();
    const id = await ctx.acceptedJob(2 * HOUR);
    await act(ctx.provider, id, "no-show");
    await prisma.booking.update({ where: { id }, data: { noShowReportedAt: new Date(Date.now() - 8 * DAY) } });
    expect((await get(ctx.customer, id)).body.data.canDisputeNoShow).toBe(false);
    const late = await dispute(ctx.customer, id, "I was there.");
    expect(late.status).toBe(409);
    expect(late.body.message).toMatch(/7 days/);
  });
});

describe("no-show counts", () => {
  it("cover the last 12 months, for the customer in lists too", async () => {
    const ctx = await setUp();
    const recent = await ctx.acceptedJob(2 * HOUR);
    const old = await ctx.acceptedJob(3 * HOUR, 3);
    await act(ctx.provider, recent, "no-show");
    await act(ctx.provider, old, "no-show");
    await dispute(ctx.customer, recent, "I was in the garden.");
    await prisma.booking.update({ where: { id: old }, data: { noShowReportedAt: new Date(Date.now() - 400 * DAY) } });

    const list = await request(app).get("/api/bookings").set("Cookie", ctx.provider.cookie);
    expect(list.body.data.items.map((b: { customerNoShows: unknown }) => b.customerNoShows)).toEqual([
      { total: 1, disputed: 1 },
      { total: 1, disputed: 1 },
    ]);
    const mine = await request(app).get("/api/bookings").set("Cookie", ctx.customer.cookie);
    expect(mine.body.data.items.every((b: { customerNoShows: unknown }) => b.customerNoShows === null)).toBe(true);
  });
});

describe("asking the provider whether a job happened", () => {
  const runAt = (at: Date) =>
    new SendReminders(
      new PrismaReminderRepository(),
      new PrismaBookingQueryService(),
      new PrismaRentalQueryService(),
      notifications,
      "UTC",
      () => at,
    ).execute();

  it("goes once, a day after an accepted job that was never started, while it can still be reported", async () => {
    const ctx = await setUp();
    const stale = await ctx.acceptedJob(30 * HOUR);
    const recent = await ctx.acceptedJob(5 * HOUR, 3);
    const tooOld = await ctx.acceptedJob(8 * DAY, 4);
    const started = await ctx.acceptedJob(30 * HOUR, 5);
    await act(ctx.provider, started, "start");
    // Only the stale one gets a reminder; the job-reminder emails from accepting don't matter here.
    await prisma.booking.updateMany({ data: { reminderSentAt: new Date() } });
    await mail.reset();

    expect((await runAt(new Date())).noShowNudges).toBe(1);
    const emails = await mail.to(ctx.provider.email);
    expect(emails.map((m) => m.subject)).toEqual(["Did the Window washing job happen?"]);
    expect(emails[0].text).toContain("If Cam Customer wasn't there, you can report a no-show until");
    expect(emails[0].text).toContain(`/bookings/${stale}`);

    expect((await runAt(new Date())).noShowNudges).toBe(0);
    const marked = await prisma.booking.findMany({ where: { noShowNudgeSentAt: { not: null } }, select: { id: true } });
    expect(marked.map((b) => b.id)).toEqual([stale]);
  });
});
