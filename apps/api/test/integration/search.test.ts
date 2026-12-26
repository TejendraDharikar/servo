import { beforeEach, describe, expect, it } from "vitest";
import { buildApp, createCategory, jobAt, prisma, request, resetDatabase, signUp } from "./helpers.js";

const app = buildApp();
const DAY = 86_400_000;

beforeEach(resetDatabase);

const day = (days: number) => jobAt(days).slice(0, 10);

type Pro = { cookie: string; providerId: string; serviceId: string };

/**
 * Three pros, one service each:
 *   Ana  Strict,   free from today
 *   Ben  Flexible, away today to day 3
 *   Cleo Standard, away today and tomorrow
 */
async function setUp() {
  const category = await createCategory();
  const other = await createCategory("plumbing");
  const customer = await signUp(app, "CUSTOMER", "Cam Customer");
  const pro = async (name: string, policy: string, away: number | null, categoryId = category.id): Promise<Pro> => {
    const { cookie } = await signUp(app, "PROVIDER", name);
    const policySet = await request(app).patch("/api/providers/me").set("Cookie", cookie).send({ cancellationPolicy: policy });
    expect(policySet.status).toBe(200);
    if (away !== null) {
      const off = await request(app)
        .post("/api/providers/me/availability/time-off")
        .set("Cookie", cookie)
        .send({ startDate: day(0), endDate: day(away), note: "Away" });
      expect(off.status, JSON.stringify(off.body)).toBe(201);
    }
    const service = await request(app)
      .post("/api/services")
      .set("Cookie", cookie)
      .send({ name: `${name}'s windows`, categoryId, price: 50, durationMinutes: 60 });
    expect(service.status).toBe(201);
    return { cookie, providerId: service.body.data.provider.id, serviceId: service.body.data.id };
  };
  const ana = await pro("Ana", "STRICT", null);
  const ben = await pro("Ben", "FLEXIBLE", 3);
  const cleo = await pro("Cleo", "STANDARD", 1);
  return { category, other, customer, ana, ben, cleo, pro };
}

type Found = { id: string; name: string; nextAvailableAt: string | null; provider: { id: string } };

const services = async (query: Record<string, string | number | boolean>) => {
  const res = await request(app).get("/api/services").query(query);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body.data as { items: Found[]; total: number; totalPages: number };
};
const providers = async (query: Record<string, string | number | boolean>) => {
  const res = await request(app).get("/api/providers").query(query);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body.data as { items: { id: string; name: string }[]; total: number };
};
const names = (items: { name: string }[]) => items.map((i) => i.name).sort();

describe("when services are next free", () => {
  it("is on every result, by the same rules as booking: hours, time off and notice", async () => {
    const ctx = await setUp();
    const found = await services({});
    const next = Object.fromEntries(found.items.map((s) => [s.name, s.nextAvailableAt]));
    // Ben is away until day 3, so his first time is 8:00 on day 4.
    expect(next["Ben's windows"]).toBe(jobAt(4, 8));
    expect(next["Cleo's windows"]).toBe(jobAt(2, 8));
    // Ana works every day from 8:00 to 20:00, with an hour's notice.
    expect(new Date(next["Ana's windows"]!).getTime()).toBeGreaterThan(Date.now() + 59 * 60_000);
    expect(new Date(next["Ana's windows"]!).getTime()).toBeLessThanOrEqual(new Date(jobAt(1, 8)).getTime());

    // An accepted job takes its time: book Cleo's first free time and it moves on.
    const booked = await request(app)
      .post("/api/bookings")
      .set("Cookie", ctx.customer.cookie)
      .send({ serviceId: ctx.cleo.serviceId, scheduledAt: jobAt(2, 8), address: "12 Harbor Lane" });
    await request(app).patch(`/api/bookings/${booked.body.data.id}`).set("Cookie", ctx.cleo.cookie).send({ action: "accept" });
    const after = await services({ query: "Cleo" });
    expect(after.items[0].nextAvailableAt).toBe(jobAt(2, 9));
  });

  it("is null when there's nothing in the next 14 days", async () => {
    const ctx = await setUp();
    await request(app)
      .post("/api/providers/me/availability/time-off")
      .set("Cookie", ctx.ana.cookie)
      .send({ startDate: day(0), endDate: day(20) });
    expect((await services({ query: "Ana" })).items[0].nextAvailableAt).toBeNull();
  });
});

describe("searching by days", () => {
  it("leaves out services with no free time then, and says when each is free", async () => {
    await setUp();
    const found = await services({ availableFrom: day(2), availableTo: day(3) });
    expect(names(found.items)).toEqual(["Ana's windows", "Cleo's windows"]);
    expect(found.total).toBe(2);
    expect(found.items.every((s) => s.nextAvailableAt === jobAt(2, 8))).toBe(true);

    const oneDay = await services({ availableFrom: day(4) });
    expect(names(oneDay.items)).toEqual(["Ana's windows", "Ben's windows", "Cleo's windows"]);
    expect(oneDay.items.every((s) => s.nextAvailableAt === jobAt(4, 8))).toBe(true);
  });

  it("pages through what's left", async () => {
    await setUp();
    const first = await services({ availableFrom: day(2), availableTo: day(5), limit: 2, page: 1 });
    const second = await services({ availableFrom: day(2), availableTo: day(5), limit: 2, page: 2 });
    expect(first).toMatchObject({ total: 3, totalPages: 2 });
    expect(first.items).toHaveLength(2);
    expect(second.items).toHaveLength(1);
    expect(names([...first.items, ...second.items])).toEqual(["Ana's windows", "Ben's windows", "Cleo's windows"]);
  });

  it("lists pros free then for a service that matches the other filters", async () => {
    const ctx = await setUp();
    expect(names((await providers({ availableFrom: day(1) })).items)).toEqual(["Ana"]);
    expect(names((await providers({ availableFrom: day(2), availableTo: day(3) })).items)).toEqual(["Ana", "Cleo"]);
    // Dee is free tomorrow, but only for a service in another category.
    await ctx.pro("Dee", "STANDARD", null, ctx.other.id);
    expect(names((await providers({ availableFrom: day(1), category: ctx.category.slug })).items)).toEqual(["Ana"]);
    expect(names((await providers({ availableFrom: day(1) })).items)).toEqual(["Ana", "Dee"]);
  });

  it("refuses days in the past, back-to-front, too long or without a start", async () => {
    await setUp();
    const refused = async (query: Record<string, string>) => {
      const res = await request(app).get("/api/services").query(query);
      expect(res.status).toBe(400);
      return res.body.message as string;
    };
    expect(await refused({ availableFrom: day(-1) })).toBe("Choose today or a later day.");
    expect(await refused({ availableFrom: day(3), availableTo: day(2) })).toBe("The last day can't be before the first.");
    expect(await refused({ availableFrom: day(0), availableTo: day(14) })).toBe("Search up to 14 days at a time.");
    expect(await refused({ availableTo: day(2) })).toBe("Choose the first day too.");
    expect((await request(app).get("/api/providers").query({ availableFrom: "next week" })).status).toBe(400);
    expect((await services({ availableFrom: day(0), availableTo: day(13) })).total).toBe(3);
  });
});

describe("sorting by the soonest free time", () => {
  it("puts whoever is free first at the top, and those with nothing free last", async () => {
    const ctx = await setUp();
    await request(app)
      .post("/api/providers/me/availability/time-off")
      .set("Cookie", ctx.ana.cookie)
      .send({ startDate: day(0), endDate: day(20) });
    const found = await services({ sort: "soonest" });
    expect(found.items.map((s) => s.name)).toEqual(["Cleo's windows", "Ben's windows", "Ana's windows"]);
    expect(found.items.at(-1)!.nextAvailableAt).toBeNull();
  });
});

describe("filtering by cancellation policy", () => {
  it("keeps pros whose policy is the one asked for or more flexible", async () => {
    await setUp();
    expect(names((await services({ cancellation: "FLEXIBLE" })).items)).toEqual(["Ben's windows"]);
    expect(names((await services({ cancellation: "STANDARD" })).items)).toEqual(["Ben's windows", "Cleo's windows"]);
    expect((await services({ cancellation: "STRICT" })).total).toBe(3);
    expect(names((await providers({ cancellation: "STANDARD" })).items)).toEqual(["Ben", "Cleo"]);
    expect((await request(app).get("/api/services").query({ cancellation: "LOOSE" })).status).toBe(400);
  });
});

describe("filtering for reliable pros", () => {
  it("leaves out late cancellations and undisputed no-shows from the last 12 months", async () => {
    const ctx = await setUp();
    const customerId = (await prisma.user.findUniqueOrThrow({ where: { email: ctx.customer.email } })).id;
    const record = (pro: Pro, data: Record<string, unknown>) =>
      prisma.booking.create({
        data: {
          customerId,
          providerId: pro.providerId,
          serviceId: pro.serviceId,
          scheduledAt: new Date(Date.now() - 20 * DAY),
          address: "12 Harbor Lane",
          price: 50,
          durationMinutes: 60,
          ...data,
        },
      });
    // Ana cancelled late; Ben didn't turn up; Cleo's no-show was disputed, and her late
    // cancellation was over a year ago, so she still counts as reliable.
    await record(ctx.ana, { status: "CANCELLED", cancelledLate: true, cancelledBy: "PROVIDER", cancelledAt: new Date(Date.now() - 30 * DAY) });
    await record(ctx.ben, { status: "NO_SHOW", noShowReportedBy: "CUSTOMER", noShowReportedAt: new Date(Date.now() - 10 * DAY) });
    await record(ctx.cleo, {
      status: "NO_SHOW",
      noShowReportedBy: "CUSTOMER",
      noShowReportedAt: new Date(Date.now() - 10 * DAY),
      noShowDisputedAt: new Date(Date.now() - 9 * DAY),
      noShowDisputeNote: "I was there.",
    });
    await record(ctx.cleo, { status: "CANCELLED", cancelledLate: true, cancelledBy: "PROVIDER", cancelledAt: new Date(Date.now() - 400 * DAY) });
    // A late cancellation by the customer says nothing about the pro.
    await record(ctx.ana, { status: "CANCELLED", cancelledLate: true, cancelledBy: "CUSTOMER", cancelledAt: new Date(Date.now() - 5 * DAY) });

    expect(names((await services({ reliable: true })).items)).toEqual(["Cleo's windows"]);
    expect(names((await providers({ reliable: true })).items)).toEqual(["Cleo"]);
    expect((await services({ reliable: false })).total).toBe(3);
    expect(names((await services({ reliable: true, cancellation: "FLEXIBLE" })).items)).toEqual([]);
  });
});
