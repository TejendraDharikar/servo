import { beforeEach, describe, expect, it } from "vitest";
import { buildMailingApp, createCategory, jobAt, prisma, request, resetDatabase, signUp } from "./helpers.js";

const { app, mail } = buildMailingApp();

beforeEach(async () => {
  await resetDatabase();
  await mail.reset();
});

type Side = { cookie: string };

/** A provider with a service, on `policy`, and a customer. */
async function setUp(policy?: "FLEXIBLE" | "STANDARD" | "STRICT") {
  const category = await createCategory();
  const provider = await signUp(app, "PROVIDER", "Pat Provider");
  const customer = await signUp(app, "CUSTOMER", "Cam Customer");
  if (policy) await setPolicy(provider, policy);
  const service = await request(app)
    .post("/api/services")
    .set("Cookie", provider.cookie)
    .send({ name: "Window washing", categoryId: category.id, price: 50, durationMinutes: 60 });
  expect(service.status).toBe(201);
  const book = async (scheduledAt: string, who: Side = customer) => {
    const res = await request(app)
      .post("/api/bookings")
      .set("Cookie", who.cookie)
      .send({ serviceId: service.body.data.id, scheduledAt, address: "12 Harbor Lane" });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body.data as { id: string; cancelPolicy: { windowHours: number; freeUntil: string } | null };
  };
  return { provider, customer, serviceId: service.body.data.id as string, providerId: service.body.data.provider.id as string, book };
}

const setPolicy = async (provider: Side, cancellationPolicy: string) => {
  const res = await request(app).patch("/api/providers/me").set("Cookie", provider.cookie).send({ cancellationPolicy });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body.data;
};
const act = (who: Side, id: string, action: string, reason?: string) =>
  request(app).patch(`/api/bookings/${id}`).set("Cookie", who.cookie).send({ action, reason });
const get = (who: Side, id: string) => request(app).get(`/api/bookings/${id}`).set("Cookie", who.cookie);

describe("a provider's policy", () => {
  it("is Standard until they choose another, and shows on their profile and services", async () => {
    const ctx = await setUp();
    expect((await request(app).get(`/api/providers/${ctx.providerId}`)).body.data).toMatchObject({
      cancellationPolicy: "STANDARD",
      lateCancellations: 0,
    });
    expect((await setPolicy(ctx.provider, "STRICT")).cancellationPolicy).toBe("STRICT");
    const service = await request(app).get(`/api/services/${ctx.serviceId}`);
    expect(service.body.data.provider.cancellationPolicy).toBe("STRICT");
    expect((await request(app).patch("/api/providers/me").set("Cookie", ctx.provider.cookie).send({ cancellationPolicy: "LOOSE" })).status).toBe(400);
  });

  it("is copied onto each booking, so changing it later doesn't touch existing ones", async () => {
    const ctx = await setUp("STRICT");
    const first = await ctx.book(jobAt(5));
    expect(first.cancelPolicy).toEqual({ windowHours: 48, freeUntil: new Date(new Date(jobAt(5)).getTime() - 48 * 3_600_000).toISOString() });
    await setPolicy(ctx.provider, "FLEXIBLE");
    expect((await get(ctx.customer, first.id)).body.data.cancelPolicy.windowHours).toBe(48);
    expect((await ctx.book(jobAt(6))).cancelPolicy?.windowHours).toBe(4);
  });
});

describe("cancelling late", () => {
  it("needs a reason, tells the other side why, and shows on the booking", async () => {
    const ctx = await setUp("STRICT");
    const booking = await ctx.book(jobAt(1));
    expect((await act(ctx.provider, booking.id, "accept")).status).toBe(200);
    expect((await get(ctx.customer, booking.id)).body.data.cancelIsLate).toBe(true);
    await mail.reset();

    const refused = await act(ctx.customer, booking.id, "cancel");
    expect(refused.status).toBe(400);
    expect(refused.body.message).toBe("It's less than 48 hours before the job, so say why you're cancelling.");
    expect(refused.body.details).toEqual([expect.objectContaining({ path: ["reason"] })]);

    const cancelled = await act(ctx.customer, booking.id, "cancel", "Our flight was moved.");
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data).toMatchObject({
      status: "CANCELLED",
      cancellation: { by: "customer", reason: "Our flight was moved.", late: true },
    });

    const [email] = await mail.to(ctx.provider.email);
    expect(email.text).toContain("Cam Customer cancelled this booking less than 48 hours before the job");
    expect(email.text).toContain('Their reason: "Our flight was moved."');
  });

  it("isn't a thing for requests nobody accepted, or before the window", async () => {
    const ctx = await setUp("STRICT");
    const request_ = await ctx.book(jobAt(1));
    expect((await get(ctx.customer, request_.id)).body.data.cancelIsLate).toBe(false);
    const cancelled = await act(ctx.customer, request_.id, "cancel");
    expect(cancelled.body.data.cancellation).toMatchObject({ late: false, reason: null });

    const later = await ctx.book(jobAt(5));
    await act(ctx.provider, later.id, "accept");
    await mail.reset();
    const free = await act(ctx.provider, later.id, "cancel");
    expect(free.body.data.cancellation).toMatchObject({ by: "provider", late: false });
    expect((await mail.to(ctx.customer.email))[0].text).toContain("Pat Provider cancelled this booking.");
  });

  it("never applies to bookings made before there were policies", async () => {
    const ctx = await setUp("STRICT");
    const booking = await ctx.book(jobAt(1));
    await act(ctx.provider, booking.id, "accept");
    await prisma.booking.update({ where: { id: booking.id }, data: { cancelWindowHours: null } });
    const view = await get(ctx.customer, booking.id);
    expect(view.body.data).toMatchObject({ cancelPolicy: null, cancelIsLate: false });
    expect((await act(ctx.customer, booking.id, "cancel")).body.data.cancellation.late).toBe(false);
  });
});

describe("late cancellations are counted", () => {
  it("on the provider's profile, for the jobs they cancelled late", async () => {
    const ctx = await setUp("STRICT");
    const late = await ctx.book(jobAt(1, 10));
    const early = await ctx.book(jobAt(5, 10));
    for (const b of [late, early]) await act(ctx.provider, b.id, "accept");
    await act(ctx.provider, late.id, "cancel", "I'm unwell.");
    await act(ctx.provider, early.id, "cancel");
    expect((await request(app).get(`/api/providers/${ctx.providerId}`)).body.data.lateCancellations).toBe(1);
  });

  it("for the provider looking at a customer's request, not for the customer", async () => {
    const ctx = await setUp("STRICT");
    const late = await ctx.book(jobAt(1, 10));
    await act(ctx.provider, late.id, "accept");
    await act(ctx.customer, late.id, "cancel", "Plans changed.");

    // Older than a year doesn't count.
    const old = await ctx.book(jobAt(1, 14));
    await act(ctx.provider, old.id, "accept");
    await act(ctx.customer, old.id, "cancel", "Plans changed again.");
    await prisma.booking.update({ where: { id: old.id }, data: { cancelledAt: new Date(Date.now() - 400 * 86_400_000) } });

    const next = await ctx.book(jobAt(3));
    expect((await get(ctx.provider, next.id)).body.data.customerLateCancellations).toBe(1);
    expect((await get(ctx.customer, next.id)).body.data.customerLateCancellations).toBeNull();
    const list = await request(app).get("/api/bookings").query({ scope: "upcoming" }).set("Cookie", ctx.provider.cookie);
    expect(list.body.data.items.map((b: { customerLateCancellations: number }) => b.customerLateCancellations)).toEqual([1]);
  });
});
