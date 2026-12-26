import { beforeEach, describe, expect, it } from "vitest";
import { buildMailingApp, createCategory, jobAt, prisma, request, resetDatabase, signUp } from "./helpers.js";

const { app, mail } = buildMailingApp();
const DAY = 24 * 60 * 60 * 1000;

beforeEach(async () => {
  await resetDatabase();
  await mail.reset();
});

type Side = { cookie: string; email: string };

async function setUp() {
  const category = await createCategory();
  const provider = await signUp(app, "PROVIDER", "Pat Provider");
  const customer = await signUp(app, "CUSTOMER", "Cam Customer");
  const service = await request(app)
    .post("/api/services")
    .set("Cookie", provider.cookie)
    .send({ name: "Window washing", categoryId: category.id, price: 50, durationMinutes: 60 });
  expect(service.status).toBe(201);
  const serviceId = service.body.data.id as string;
  const providerId = service.body.data.provider.id as string;
  const book = async (body: object = { repeatEveryWeeks: 2 }) => {
    const res = await request(app)
      .post("/api/bookings")
      .set("Cookie", customer.cookie)
      .send({ serviceId, scheduledAt: jobAt(2), address: "12 Harbor Lane", details: "Ring twice", ...body });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body.data;
  };
  return { provider, customer, serviceId, providerId, book };
}

const act = async (who: Side, id: string, action: string, reason?: string) => {
  const res = await request(app).patch(`/api/bookings/${id}`).set("Cookie", who.cookie).send({ action, reason });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body.data;
};
const finish = async (pro: Side, id: string) => {
  await act(pro, id, "accept");
  await act(pro, id, "start");
  return act(pro, id, "complete");
};
const seriesBookings = (seriesId: string) =>
  prisma.booking.findMany({ where: { seriesId }, orderBy: { scheduledAt: "asc" } });
const seriesOf = async (bookingId: string) =>
  (await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } })).seriesId as string;

describe("repeating jobs", () => {
  it("request the next one, same weekday and time, when one is done, and tell both sides", async () => {
    const ctx = await setUp();
    const first = await ctx.book();
    expect(first.repeat).toEqual({ everyWeeks: 2, active: true, endReason: null, endedAt: null });
    await mail.reset();

    await finish(ctx.provider, first.id);
    const [, next] = await seriesBookings(await seriesOf(first.id));
    expect(next).toMatchObject({
      status: "PENDING",
      customerId: first.customer.id,
      address: "12 Harbor Lane",
      details: "Ring twice",
    });
    expect(next.scheduledAt.getTime() - new Date(first.scheduledAt).getTime()).toBe(14 * DAY);

    const customerMail = await mail.to(ctx.customer.email);
    expect(customerMail.map((m) => m.subject)).toContain("Your next Window washing is requested");
    expect((await mail.to(ctx.provider.email)).map((m) => m.subject)).toContain("New booking request: Window washing");

    const view = (await request(app).get(`/api/bookings/${next.id}`).set("Cookie", ctx.provider.cookie)).body.data;
    expect(view.repeat).toMatchObject({ everyWeeks: 2, active: true });
    expect(view.allowedActions).toEqual(["accept", "reject", "cancel"]);
  });

  it("skip a cancelled job: the next one is still requested", async () => {
    const ctx = await setUp();
    const first = await ctx.book({ repeatEveryWeeks: 1 });
    await act(ctx.customer, first.id, "cancel");
    const bookings = await seriesBookings(await seriesOf(first.id));
    expect(bookings.map((b) => b.status)).toEqual(["CANCELLED", "PENDING"]);
    expect(bookings[1].scheduledAt.getTime() - bookings[0].scheduledAt.getTime()).toBe(7 * DAY);
  });

  it("stop when the pro declines one, or a job is reported as a no-show", async () => {
    const ctx = await setUp();
    const first = await ctx.book();
    const declined = await act(ctx.provider, first.id, "reject");
    expect(declined.repeat).toMatchObject({ active: false, endReason: "declined" });
    expect(await seriesBookings(await seriesOf(first.id))).toHaveLength(1);

    const second = await ctx.book();
    await act(ctx.provider, second.id, "accept");
    await prisma.booking.update({ where: { id: second.id }, data: { scheduledAt: new Date(Date.now() - 2 * 60 * 60 * 1000) } });
    const reported = await act(ctx.provider, second.id, "no-show");
    expect(reported.repeat).toMatchObject({ active: false, endReason: "no-show" });
  });

  it("stop, and ask the customer to pick a time, when the next time isn't free", async () => {
    const ctx = await setUp();
    const first = await ctx.book();
    const nextDay = new Date(new Date(first.scheduledAt).getTime() + 14 * DAY);
    const day = new Date(`${nextDay.toISOString().slice(0, 10)}T00:00:00Z`);
    await prisma.timeOff.create({ data: { providerId: ctx.providerId, startDate: day, endDate: day } });
    await mail.reset();

    const done = await finish(ctx.provider, first.id);
    expect(done.repeat).toMatchObject({ active: false, endReason: "unavailable" });
    expect(await seriesBookings(await seriesOf(first.id))).toHaveLength(1);
    const email = (await mail.to(ctx.customer.email)).find((m) => m.subject === "Your Window washing isn't repeating any more");
    expect(email?.text).toContain("isn't free for them");
    expect(email?.text).toContain(`/services/${ctx.serviceId}/book?again=${first.id}`);
  });

  it("stop when the service is hidden", async () => {
    const ctx = await setUp();
    const first = await ctx.book();
    await act(ctx.provider, first.id, "accept");
    await act(ctx.provider, first.id, "start");
    const hidden = await request(app).patch(`/api/services/${ctx.serviceId}`).set("Cookie", ctx.provider.cookie).send({ isActive: false });
    expect(hidden.status).toBe(200);
    const done = await act(ctx.provider, first.id, "complete");
    expect(done.repeat).toMatchObject({ active: false, endReason: "service-gone" });
  });

  it("can be stopped by either side, once, and the other side is told", async () => {
    const ctx = await setUp();
    const first = await ctx.book();
    await mail.reset();
    const stop = (who: Side, id = first.id) => request(app).post(`/api/bookings/${id}/stop-repeating`).set("Cookie", who.cookie);

    const stopped = await stop(ctx.customer);
    expect(stopped.status).toBe(200);
    expect(stopped.body.data.repeat).toMatchObject({ active: false, endReason: "customer" });
    expect((await mail.to(ctx.provider.email)).map((m) => m.subject)).toContain("Cam Customer stopped repeating Window washing");
    expect((await stop(ctx.provider)).status).toBe(409);

    // The job itself stays, and finishing it books nothing more.
    await finish(ctx.provider, first.id);
    expect(await seriesBookings(await seriesOf(first.id))).toHaveLength(1);

    const once = await ctx.book({ repeatEveryWeeks: undefined });
    expect(once.repeat).toBeNull();
    expect((await stop(ctx.customer, once.id)).status).toBe(400);
    const stranger = await signUp(app, "CUSTOMER", "Sam Stranger");
    expect([403, 404]).toContain((await stop(stranger, once.id)).status);
  });

  it("only every 1, 2 or 4 weeks", async () => {
    const ctx = await setUp();
    const res = await request(app)
      .post("/api/bookings")
      .set("Cookie", ctx.customer.cookie)
      .send({ serviceId: ctx.serviceId, scheduledAt: jobAt(2), address: "12 Harbor Lane", repeatEveryWeeks: 3 });
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).toContain("every 2 weeks");
  });

  it("stop when the customer deletes their account", async () => {
    const ctx = await setUp();
    const first = await ctx.book();
    const deleted = await request(app).delete("/api/auth/me").set("Cookie", ctx.customer.cookie).send({ password: "password123" });
    expect(deleted.status).toBe(200);
    const series = await prisma.bookingSeries.findUniqueOrThrow({ where: { id: await seriesOf(first.id) } });
    expect(series.endReason).toBe("ACCOUNT_DELETED");
  });
});
