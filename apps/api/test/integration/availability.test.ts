import { beforeEach, describe, expect, it } from "vitest";
import { buildApp, createCategory, jobAt, request, resetDatabase, signUp } from "./helpers.js";

const app = buildApp();

beforeEach(resetDatabase);

/** A provider with a 2-hour service, and a customer. */
async function setUp() {
  const category = await createCategory();
  const provider = await signUp(app, "PROVIDER", "Pat Provider");
  const customer = await signUp(app, "CUSTOMER", "Cam Customer");
  const created = await request(app)
    .post("/api/services")
    .set("Cookie", provider.cookie)
    .send({ name: "Window washing", categoryId: category.id, price: 50, durationMinutes: 120 });
  expect(created.status).toBe(201);
  expect(created.body.data.durationMinutes).toBe(120);
  return { provider, customer, service: created.body.data as { id: string } };
}

type Ctx = Awaited<ReturnType<typeof setUp>>;

const book = (ctx: Ctx, scheduledAt: string) =>
  request(app)
    .post("/api/bookings")
    .set("Cookie", ctx.customer.cookie)
    .send({ serviceId: ctx.service.id, scheduledAt, address: "12 Harbor Lane" });

const act = (ctx: Ctx, id: string, action: string) =>
  request(app).patch(`/api/bookings/${id}`).set("Cookie", ctx.provider.cookie).send({ action });

const slotsOn = async (ctx: Ctx, date: string) => {
  const res = await request(app).get(`/api/services/${ctx.service.id}/availability`).query({ date });
  expect(res.status).toBe(200);
  return res.body.data as { status: string; slots: string[]; durationMinutes: number; timeZone: string };
};

const day = (days: number) => jobAt(days).slice(0, 10);

describe("working hours", () => {
  it("start at 8:00 to 20:00 every day, and the provider can set their own", async () => {
    const ctx = await setUp();
    const mine = await request(app).get("/api/providers/me/availability").set("Cookie", ctx.provider.cookie);
    expect(mine.status).toBe(200);
    expect(mine.body.data).toMatchObject({ timeZone: "UTC", usesDefaultHours: true, timeOff: [] });

    const open = await slotsOn(ctx, day(3));
    expect(open).toMatchObject({ status: "open", durationMinutes: 120, timeZone: "UTC" });
    expect(open.slots[0]).toBe(jobAt(3, 8));
    expect(open.slots.at(-1)).toBe(jobAt(3, 18));

    // Only the weekday three days from now, 9:00 to 13:00.
    const weekday = new Date(jobAt(3)).getUTCDay();
    const saved = await request(app)
      .put("/api/providers/me/availability/hours")
      .set("Cookie", ctx.provider.cookie)
      .send({ hours: [{ weekday, startMinute: 9 * 60, endMinute: 13 * 60 }] });
    expect(saved.status).toBe(200);
    expect(saved.body.data.usesDefaultHours).toBe(false);

    expect((await slotsOn(ctx, day(3))).slots).toEqual([jobAt(3, 9), jobAt(3, 9, 30), jobAt(3, 10), jobAt(3, 10, 30), jobAt(3, 11)]);
    expect(await slotsOn(ctx, day(4))).toEqual(expect.objectContaining({ status: "closed", slots: [] }));

    expect((await book(ctx, jobAt(3, 12))).status).toBe(400);
    expect((await book(ctx, jobAt(4, 10))).status).toBe(400);
    expect((await book(ctx, jobAt(3, 11))).status).toBe(201);
  });

  it("can have a break: two windows a day, and a job can't run across it", async () => {
    const ctx = await setUp();
    const weekday = new Date(jobAt(3)).getUTCDay();
    // 8:00–12:00, lunch, 13:00–17:00 (sent out of order: the API sorts them).
    const saved = await request(app)
      .put("/api/providers/me/availability/hours")
      .set("Cookie", ctx.provider.cookie)
      .send({
        hours: [
          { weekday, startMinute: 13 * 60, endMinute: 17 * 60 },
          { weekday, startMinute: 8 * 60, endMinute: 12 * 60 },
        ],
      });
    expect(saved.status, JSON.stringify(saved.body)).toBe(200);
    expect(saved.body.data.hours).toEqual([
      { weekday, startMinute: 480, endMinute: 720 },
      { weekday, startMinute: 780, endMinute: 1020 },
    ]);

    // Two-hour jobs: 8:00 to 10:00 in the morning, 13:00 to 15:00 after lunch.
    expect((await slotsOn(ctx, day(3))).slots).toEqual([
      jobAt(3, 8), jobAt(3, 8, 30), jobAt(3, 9), jobAt(3, 9, 30), jobAt(3, 10),
      jobAt(3, 13), jobAt(3, 13, 30), jobAt(3, 14), jobAt(3, 14, 30), jobAt(3, 15),
    ]);
    expect((await book(ctx, jobAt(3, 11))).status).toBe(400);
    expect((await book(ctx, jobAt(3, 12))).status).toBe(400);
    expect((await book(ctx, jobAt(3, 13))).status).toBe(201);

    const overlapping = await request(app)
      .put("/api/providers/me/availability/hours")
      .set("Cookie", ctx.provider.cookie)
      .send({
        hours: [
          { weekday, startMinute: 8 * 60, endMinute: 12 * 60 },
          { weekday, startMinute: 11 * 60, endMinute: 15 * 60 },
        ],
      });
    expect(overlapping.status).toBe(400);
    expect(overlapping.body.message).toContain("8:00–12:00 and 11:00–15:00 overlap");
  });

  it("can be narrowed for one service, and reset to whenever the provider works", async () => {
    const ctx = await setUp();
    const weekday = new Date(jobAt(3)).getUTCDay();
    const edit = (body: object) => request(app).patch(`/api/services/${ctx.service.id}`).set("Cookie", ctx.provider.cookie).send(body);

    // Only 14:00 to 18:00 on that weekday, inside the default 8:00 to 20:00.
    const narrowed = await edit({ hours: [{ weekday, startMinute: 14 * 60, endMinute: 18 * 60 }] });
    expect(narrowed.status, JSON.stringify(narrowed.body)).toBe(200);
    expect(narrowed.body.data.hours).toEqual([{ weekday, startMinute: 840, endMinute: 1080 }]);
    expect((await request(app).get(`/api/services/${ctx.service.id}`)).body.data.hours).toHaveLength(1);
    expect((await slotsOn(ctx, day(3))).slots).toEqual([jobAt(3, 14), jobAt(3, 14, 30), jobAt(3, 15), jobAt(3, 15, 30), jobAt(3, 16)]);
    expect((await slotsOn(ctx, day(4))).status).toBe("closed");
    expect((await book(ctx, jobAt(3, 10))).status).toBe(400);

    // The provider's own hours still apply: they stop at 16:00 that day.
    await request(app)
      .put("/api/providers/me/availability/hours")
      .set("Cookie", ctx.provider.cookie)
      .send({ hours: [{ weekday, startMinute: 9 * 60, endMinute: 16 * 60 }] })
      .expect(200);
    expect((await slotsOn(ctx, day(3))).slots).toEqual([jobAt(3, 14)]);

    expect((await edit({ hours: [] })).status).toBe(400);
    expect((await edit({ hours: [{ weekday, startMinute: 14 * 60, endMinute: 15 * 60 }] })).body.message).toContain("long enough");
    expect((await edit({ hours: null })).body.data.hours).toBeNull();
    expect((await slotsOn(ctx, day(3))).slots[0]).toBe(jobAt(3, 9));
  });

  it("are validated and only for providers", async () => {
    const ctx = await setUp();
    const odd = await request(app)
      .put("/api/providers/me/availability/hours")
      .set("Cookie", ctx.provider.cookie)
      .send({ hours: [{ weekday: 1, startMinute: 545, endMinute: 600 }] });
    expect(odd.status).toBe(400);
    const asCustomer = await request(app).get("/api/providers/me/availability").set("Cookie", ctx.customer.cookie);
    expect(asCustomer.status).toBe(403);
    expect((await request(app).get(`/api/services/${ctx.service.id}/availability`).query({ date: "soon" })).status).toBe(400);
    expect((await request(app).get(`/api/services/missing/availability`).query({ date: day(2) })).status).toBe(404);
  });
});

describe("double booking", () => {
  it("lets several people ask for the same time, but the provider can accept only one", async () => {
    const ctx = await setUp();
    const first = await book(ctx, jobAt(2, 10));
    const overlapping = await book(ctx, jobAt(2, 11));
    const after = await book(ctx, jobAt(2, 12));
    expect([first.status, overlapping.status, after.status]).toEqual([201, 201, 201]);
    expect(first.body.data.durationMinutes).toBe(120);

    expect((await act(ctx, first.body.data.id, "accept")).status).toBe(200);
    const refused = await act(ctx, overlapping.body.data.id, "accept");
    expect(refused.status).toBe(409);
    expect(refused.body.message).toMatch(/already have a job at that time/);
    // Starting when the other ends is fine.
    expect((await act(ctx, after.body.data.id, "accept")).status).toBe(200);

    // Accepted jobs come off the times offered, and new requests over them are refused.
    const { slots } = await slotsOn(ctx, day(2));
    expect(slots).toContain(jobAt(2, 8));
    expect(slots).not.toContain(jobAt(2, 9));
    expect(slots).not.toContain(jobAt(2, 13));
    expect(slots).toContain(jobAt(2, 14));
    expect((await book(ctx, jobAt(2, 9))).status).toBe(409);

    // Cancelling the first frees its time for the one that was refused.
    expect((await act(ctx, first.body.data.id, "cancel")).status).toBe(200);
    expect((await act(ctx, overlapping.body.data.id, "accept")).status).toBe(409); // still overlaps the 12:00 job
    expect((await act(ctx, after.body.data.id, "cancel")).status).toBe(200);
    expect((await act(ctx, overlapping.body.data.id, "accept")).status).toBe(200);
  });

  it("accepts only one of two overlapping requests accepted at the same moment", async () => {
    const ctx = await setUp();
    const a = await book(ctx, jobAt(2, 10));
    const b = await book(ctx, jobAt(2, 10, 30));
    const results = await Promise.all([act(ctx, a.body.data.id, "accept"), act(ctx, b.body.data.id, "accept")]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  });
});

describe("time off", () => {
  it("closes those days, and can't be added over an accepted job", async () => {
    const ctx = await setUp();
    const job = await book(ctx, jobAt(5, 10));
    expect((await act(ctx, job.body.data.id, "accept")).status).toBe(200);

    const addTimeOff = (startDate: string, endDate: string) =>
      request(app)
        .post("/api/providers/me/availability/time-off")
        .set("Cookie", ctx.provider.cookie)
        .send({ startDate, endDate, note: "Family visit" });

    const blocked = await addTimeOff(day(4), day(6));
    expect(blocked.status).toBe(409);
    expect(blocked.body.message).toMatch(/an accepted job on those days/);

    const added = await addTimeOff(day(7), day(8));
    expect(added.status).toBe(201);
    expect(added.body.data.timeOff).toEqual([
      { id: expect.any(String), startDate: day(7), endDate: day(8), note: "Family visit" },
    ]);
    expect((await slotsOn(ctx, day(8))).status).toBe("away");
    const refused = await book(ctx, jobAt(7, 10));
    expect(refused.status).toBe(400);
    expect(refused.body.message).toMatch(/away that day/);

    const id = added.body.data.timeOff[0].id;
    const removed = await request(app)
      .delete(`/api/providers/me/availability/time-off/${id}`)
      .set("Cookie", ctx.provider.cookie);
    expect(removed.status).toBe(200);
    expect(removed.body.data.timeOff).toEqual([]);
    expect((await book(ctx, jobAt(7, 10))).status).toBe(201);
    const again = await request(app)
      .delete(`/api/providers/me/availability/time-off/${id}`)
      .set("Cookie", ctx.provider.cookie);
    expect(again.status).toBe(404);
  });
});
