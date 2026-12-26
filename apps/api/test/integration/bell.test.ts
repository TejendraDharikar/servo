import { beforeEach, describe, expect, it } from "vitest";
import { buildBellApp, createCategory, jobAt, prisma, request, resetDatabase, signUp } from "./helpers.js";
import { PruneNotifications } from "../../src/application/use-cases/notifications/notifications.use-cases.js";
import { PrismaNotificationRepository } from "../../src/infrastructure/repositories/prisma-notification.repository.js";

const { app, bell } = buildBellApp();
const DAY = 24 * 60 * 60 * 1000;

beforeEach(async () => {
  await resetDatabase();
});

type Side = { cookie: string };

async function setUp() {
  const category = await createCategory();
  const provider = await signUp(app, "PROVIDER", "Pat Provider");
  const customer = await signUp(app, "CUSTOMER", "Cam Customer");
  const service = await request(app)
    .post("/api/services")
    .set("Cookie", provider.cookie)
    .send({ name: "Window washing", categoryId: category.id, price: 50, durationMinutes: 60 });
  expect(service.status).toBe(201);
  const book = async () => {
    const booked = await request(app)
      .post("/api/bookings")
      .set("Cookie", customer.cookie)
      .send({ serviceId: service.body.data.id, scheduledAt: jobAt(3), address: "12 Harbor Lane" });
    expect(booked.status, JSON.stringify(booked.body)).toBe(201);
    await bell.settled();
    return booked.body.data.id as string;
  };
  return { provider, customer, book };
}

const list = (who: Side, query = "") => request(app).get(`/api/notifications${query}`).set("Cookie", who.cookie);
const unread = async (who: Side) =>
  (await request(app).get("/api/notifications/unread-count").set("Cookie", who.cookie)).body.data.unread as number;
const markRead = (who: Side, body: object) => request(app).post("/api/notifications/read").set("Cookie", who.cookie).send(body);
const act = async (who: Side, id: string, action: string, reason?: string) => {
  const res = await request(app).patch(`/api/bookings/${id}`).set("Cookie", who.cookie).send({ action, reason });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  await bell.settled();
};

describe("the bell", () => {
  it("tells the pro about a new request, and the customer when it's accepted", async () => {
    const ctx = await setUp();
    const id = await ctx.book();

    const forPro = (await list(ctx.provider)).body.data;
    expect(forPro).toMatchObject({ total: 1, unread: 1 });
    expect(forPro.items[0]).toMatchObject({
      kind: "BOOKING",
      title: "New booking request",
      link: `/bookings/${id}`,
      readAt: null,
    });
    expect(forPro.items[0].body).toMatch(/^Cam Customer · Window washing · \w{3}, \w{3} \d+ at 10:00 AM$/);
    expect(await unread(ctx.customer)).toBe(0);

    await act(ctx.provider, id, "accept");
    const forCustomer = (await list(ctx.customer)).body.data.items;
    expect(forCustomer).toHaveLength(1);
    expect(forCustomer[0]).toMatchObject({ title: "Booking accepted", link: `/bookings/${id}` });
    expect(forCustomer[0].body).toMatch(/^Pat Provider · Window washing/);
  });

  it("names a late cancellation and its reason, newest first", async () => {
    const ctx = await setUp();
    const id = await ctx.book();
    await act(ctx.provider, id, "accept");
    await prisma.booking.update({ where: { id }, data: { scheduledAt: new Date(Date.now() + 2 * 60 * 60 * 1000) } });
    await act(ctx.customer, id, "cancel", "My flight was moved.");

    const items = (await list(ctx.provider)).body.data.items;
    expect(items.map((n: { title: string }) => n.title)).toEqual(["Booking cancelled late", "New booking request"]);
    expect(items[0].body).toMatch(/^Cam Customer · Window washing · .* · “My flight was moved\.”$/);
  });

  it("marks some or all read, and only the person's own", async () => {
    const ctx = await setUp();
    await ctx.book();
    await ctx.book();
    const [newest, older] = (await list(ctx.provider)).body.data.items;

    const someoneElse = await markRead(ctx.customer, { ids: [newest.id] });
    expect(someoneElse.status).toBe(200);
    expect(await unread(ctx.provider)).toBe(2);

    const one = await markRead(ctx.provider, { ids: [newest.id] });
    expect(one.body.data).toEqual({ unread: 1 });
    const after = (await list(ctx.provider)).body.data.items;
    expect(after[0].readAt).not.toBeNull();
    expect(after[1]).toMatchObject({ id: older.id, readAt: null });

    expect((await markRead(ctx.provider, { all: true })).body.data).toEqual({ unread: 0 });
    expect((await markRead(ctx.provider, { ids: [] })).status).toBe(400);
    expect((await markRead(ctx.provider, { all: false })).status).toBe(400);
  });

  it("pages, and needs a sign-in", async () => {
    const ctx = await setUp();
    for (let i = 0; i < 3; i++) await ctx.book();
    const page = (await list(ctx.provider, "?limit=2&page=2")).body.data;
    expect(page).toMatchObject({ total: 3, page: 2, totalPages: 2, unread: 3 });
    expect(page.items).toHaveLength(1);
    expect((await request(app).get("/api/notifications")).status).toBe(401);
    expect((await request(app).get("/api/notifications/unread-count")).status).toBe(401);
  });

  it("drops notifications after 90 days", async () => {
    const ctx = await setUp();
    await ctx.book();
    await ctx.book();
    const [, old] = (await list(ctx.provider)).body.data.items;
    await prisma.notification.update({ where: { id: old.id }, data: { createdAt: new Date(Date.now() - 91 * DAY) } });

    expect(await new PruneNotifications(new PrismaNotificationRepository()).execute()).toEqual({ deleted: 1 });
    expect((await list(ctx.provider)).body.data.total).toBe(1);
  });

  it("forgets someone who deletes their account, in their bell and in others'", async () => {
    const ctx = await setUp();
    const id = await ctx.book();
    await act(ctx.provider, id, "accept");
    // Accounts with jobs still to come can't be deleted; this one is done.
    await prisma.booking.update({ where: { id }, data: { status: "COMPLETED" } });
    expect(await prisma.notification.count({ where: { bookingId: id } })).toBe(2);
    // Someone else's notification about something else stays.
    const bystander = await signUp(app, "CUSTOMER", "Bea Bystander");
    await prisma.notification.create({
      data: { userId: await userId(bystander.email), kind: "ACCOUNT", title: "Kept", link: "/" },
    });

    const deleted = await request(app).delete("/api/auth/me").set("Cookie", ctx.customer.cookie).send({ password: "password123" });
    expect(deleted.status).toBe(200);
    expect(await prisma.notification.count({ where: { bookingId: id } })).toBe(0);
    expect(await prisma.notification.count({ where: { title: "Kept" } })).toBe(1);
  });

  it("isn't sent to a deleted account", async () => {
    const ctx = await setUp();
    const id = await ctx.book();
    await request(app).delete("/api/auth/me").set("Cookie", ctx.provider.cookie).send({ password: "password123" });
    await prisma.booking.update({ where: { id }, data: { status: "PENDING" } });
    await act(ctx.customer, id, "cancel");
    expect(await prisma.notification.count()).toBe(0);
  });
});

async function userId(email: string) {
  return (await prisma.user.findUniqueOrThrow({ where: { email } })).id;
}
