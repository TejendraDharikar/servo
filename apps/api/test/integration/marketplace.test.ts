import { beforeEach, describe, expect, it } from "vitest";
import { buildApp, createCategory, inDays, jobAt, prisma, request, resetDatabase, signUp } from "./helpers.js";

const app = buildApp();

beforeEach(resetDatabase);

/** A provider with one active service, and a customer. */
async function marketplace() {
  const category = await createCategory();
  const provider = await signUp(app, "PROVIDER", "Pat Provider");
  const customer = await signUp(app, "CUSTOMER", "Cam Customer");
  const created = await request(app)
    .post("/api/services")
    .set("Cookie", provider.cookie)
    .send({ name: "Window washing", categoryId: category.id, price: 49.5, description: "Up to 3 floors" });
  expect(created.status).toBe(201);
  return { category, provider, customer, service: created.body.data };
}

/** Each job on its own day, so a provider can accept any number of them. */
let lastJobDay = 1;

async function completedBooking(ctx: Awaited<ReturnType<typeof marketplace>>) {
  const booked = await request(app)
    .post("/api/bookings")
    .set("Cookie", ctx.customer.cookie)
    .send({ serviceId: ctx.service.id, scheduledAt: jobAt(++lastJobDay), address: "12 Harbor Lane" });
  expect(booked.status).toBe(201);
  for (const action of ["accept", "start", "complete"]) {
    const res = await request(app)
      .patch(`/api/bookings/${booked.body.data.id}`)
      .set("Cookie", ctx.provider.cookie)
      .send({ action });
    expect(res.status).toBe(200);
  }
  return booked.body.data.id as string;
}

describe("catalog", () => {
  it("lists a provider's active service publicly, and only providers can create services", async () => {
    const ctx = await marketplace();
    const list = await request(app).get("/api/services").query({ query: "window" });
    expect(list.body.data.items.map((s: { id: string }) => s.id)).toEqual([ctx.service.id]);
    expect(list.body.data.items[0].provider.name).toBe("Pat Provider");

    const asCustomer = await request(app)
      .post("/api/services")
      .set("Cookie", ctx.customer.cookie)
      .send({ name: "Nope", categoryId: ctx.category.id, price: 1 });
    expect(asCustomer.status).toBe(403);
  });

  it("keeps the provider's starting price in line with their cheapest active service", async () => {
    const ctx = await marketplace();
    await request(app)
      .post("/api/services")
      .set("Cookie", ctx.provider.cookie)
      .send({ name: "Quick rinse", categoryId: ctx.category.id, price: 20 });
    const provider = await request(app).get(`/api/providers/${ctx.service.provider.id}`);
    expect(provider.body.data.startingPrice).toBe(20);
  });
});

describe("bookings", () => {
  it("runs the lifecycle, counts the completed job, and keeps it private", async () => {
    const ctx = await marketplace();
    const id = await completedBooking(ctx);

    const asCustomer = await request(app).get(`/api/bookings/${id}`).set("Cookie", ctx.customer.cookie);
    expect(asCustomer.body.data).toMatchObject({ status: "COMPLETED", price: 49.5, canReview: true, review: null });

    const provider = await prisma.provider.findUniqueOrThrow({ where: { id: ctx.service.provider.id } });
    expect(provider.completedJobs).toBe(1);

    const stranger = await signUp(app, "CUSTOMER");
    expect((await request(app).get(`/api/bookings/${id}`).set("Cookie", stranger.cookie)).status).toBe(404);
  });

  it("lets only one of two simultaneous actions win", async () => {
    const ctx = await marketplace();
    const booked = await request(app)
      .post("/api/bookings")
      .set("Cookie", ctx.customer.cookie)
      .send({ serviceId: ctx.service.id, scheduledAt: jobAt(3), address: "12 Harbor Lane" });
    const id = booked.body.data.id;
    const [accept, cancel] = await Promise.all([
      request(app).patch(`/api/bookings/${id}`).set("Cookie", ctx.provider.cookie).send({ action: "accept" }),
      request(app).patch(`/api/bookings/${id}`).set("Cookie", ctx.customer.cookie).send({ action: "cancel" }),
    ]);
    expect([accept.status, cancel.status].sort()).toEqual([200, 409]);
  });

  it("refuses bookings in the past", async () => {
    const ctx = await marketplace();
    const res = await request(app)
      .post("/api/bookings")
      .set("Cookie", ctx.customer.cookie)
      .send({ serviceId: ctx.service.id, scheduledAt: inDays(-1), address: "12 Harbor Lane" });
    expect(res.status).toBe(400);
  });
});

describe("reviews", () => {
  it("records the review and recomputes provider and service ratings", async () => {
    const ctx = await marketplace();
    const first = await completedBooking(ctx);
    const second = await completedBooking(ctx);

    const r1 = await request(app)
      .post(`/api/bookings/${first}/review`)
      .set("Cookie", ctx.customer.cookie)
      .send({ rating: 5, comment: "  Spotless!  " });
    expect(r1.status).toBe(201);
    expect(r1.body.data).toMatchObject({ canReview: false, review: { rating: 5, comment: "Spotless!" } });

    await request(app).post(`/api/bookings/${second}/review`).set("Cookie", ctx.customer.cookie).send({ rating: 4 });

    const provider = (await request(app).get(`/api/providers/${ctx.service.provider.id}`)).body.data;
    expect(provider).toMatchObject({ rating: 4.5, reviewsCount: 2, completedJobs: 2 });
    expect(provider.recentReviews[0]).toMatchObject({ customerName: "Cam Customer", serviceName: "Window washing" });
    const service = (await request(app).get(`/api/services/${ctx.service.id}`)).body.data;
    expect(service).toMatchObject({ rating: 4.5, reviewsCount: 2 });
  });

  it("allows one review per booking, even when submitted twice at once", async () => {
    const ctx = await marketplace();
    const id = await completedBooking(ctx);
    const send = () => request(app).post(`/api/bookings/${id}/review`).set("Cookie", ctx.customer.cookie).send({ rating: 5 });
    const statuses = (await Promise.all([send(), send()])).map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409]);
    expect(await prisma.review.count()).toBe(1);
    const provider = await prisma.provider.findUniqueOrThrow({ where: { id: ctx.service.provider.id } });
    expect(provider.reviewsCount).toBe(1);
  });

  it("keeps counts right when different bookings are reviewed at the same time", async () => {
    const ctx = await marketplace();
    const ids = await Promise.all([completedBooking(ctx), completedBooking(ctx), completedBooking(ctx)]);
    const results = await Promise.all(
      ids.map((id, i) =>
        request(app).post(`/api/bookings/${id}/review`).set("Cookie", ctx.customer.cookie).send({ rating: i + 3 }),
      ),
    );
    expect(results.map((r) => r.status)).toEqual([201, 201, 201]);
    const provider = await prisma.provider.findUniqueOrThrow({ where: { id: ctx.service.provider.id } });
    expect(provider.reviewsCount).toBe(3);
    expect(provider.rating).toBe(4);
  });

  it("refuses the provider and unfinished jobs, and validates the rating", async () => {
    const ctx = await marketplace();
    const id = await completedBooking(ctx);
    const asProvider = await request(app).post(`/api/bookings/${id}/review`).set("Cookie", ctx.provider.cookie).send({ rating: 5 });
    expect(asProvider.status).toBe(403);
    const bad = await request(app).post(`/api/bookings/${id}/review`).set("Cookie", ctx.customer.cookie).send({ rating: 7 });
    expect(bad.status).toBe(400);

    const pending = await request(app)
      .post("/api/bookings")
      .set("Cookie", ctx.customer.cookie)
      .send({ serviceId: ctx.service.id, scheduledAt: jobAt(4, 17), address: "12 Harbor Lane" });
    const early = await request(app)
      .post(`/api/bookings/${pending.body.data.id}/review`)
      .set("Cookie", ctx.customer.cookie)
      .send({ rating: 5 });
    expect(early.status).toBe(409);
  });

  it("pages through a provider's reviews, newest first", async () => {
    const ctx = await marketplace();
    for (let i = 1; i <= 3; i++) {
      const id = await completedBooking(ctx);
      await request(app).post(`/api/bookings/${id}/review`).set("Cookie", ctx.customer.cookie).send({ rating: 5, comment: `#${i}` });
    }
    const page1 = await request(app).get(`/api/providers/${ctx.service.provider.id}/reviews`).query({ limit: 2 });
    const page2 = await request(app).get(`/api/providers/${ctx.service.provider.id}/reviews`).query({ limit: 2, page: 2 });
    expect(page1.body.data).toMatchObject({ total: 3, totalPages: 2 });
    expect([...page1.body.data.items, ...page2.body.data.items].map((r: { comment: string }) => r.comment)).toEqual([
      "#3",
      "#2",
      "#1",
    ]);
    expect((await request(app).get("/api/providers/unknown/reviews")).status).toBe(404);
  });
});

describe("review edits and replies", () => {
  const as = (ctx: Awaited<ReturnType<typeof marketplace>>, who: "customer" | "provider") => ctx[who].cookie;

  it("lets the customer edit their review, recomputing the ratings", async () => {
    const ctx = await marketplace();
    const first = await completedBooking(ctx);
    const second = await completedBooking(ctx);
    await request(app).post(`/api/bookings/${first}/review`).set("Cookie", as(ctx, "customer")).send({ rating: 5 });
    await request(app).post(`/api/bookings/${second}/review`).set("Cookie", as(ctx, "customer")).send({ rating: 4, comment: "Good" });

    const edited = await request(app)
      .patch(`/api/bookings/${second}/review`)
      .set("Cookie", as(ctx, "customer"))
      .send({ rating: 2, comment: "  Streaks everywhere the next day  " });
    expect(edited.status).toBe(200);
    expect(edited.body.data).toMatchObject({
      canEditReview: true,
      canReplyToReview: false,
      review: { rating: 2, comment: "Streaks everywhere the next day" },
    });
    expect(edited.body.data.review.editedAt).toEqual(expect.any(String));

    const provider = (await request(app).get(`/api/providers/${ctx.service.provider.id}`)).body.data;
    expect(provider).toMatchObject({ rating: 3.5, reviewsCount: 2 });
    const service = (await request(app).get(`/api/services/${ctx.service.id}`)).body.data;
    expect(service).toMatchObject({ rating: 3.5, reviewsCount: 2 });
    const listed = (await request(app).get(`/api/providers/${ctx.service.provider.id}/reviews`)).body.data.items;
    expect(listed.find((r: { rating: number }) => r.rating === 2).editedAt).toEqual(expect.any(String));
    expect(listed.find((r: { rating: number }) => r.rating === 5).editedAt).toBeNull();
  });

  it("lets the customer delete their review and write a new one", async () => {
    const ctx = await marketplace();
    const id = await completedBooking(ctx);
    await request(app).post(`/api/bookings/${id}/review`).set("Cookie", as(ctx, "customer")).send({ rating: 1 });

    const deleted = await request(app).delete(`/api/bookings/${id}/review`).set("Cookie", as(ctx, "customer"));
    expect(deleted.status).toBe(200);
    expect(deleted.body.data).toMatchObject({ review: null, canReview: true, canEditReview: false });
    const provider = await prisma.provider.findUniqueOrThrow({ where: { id: ctx.service.provider.id } });
    expect(provider).toMatchObject({ reviewsCount: 0 });
    expect(Number(provider.rating)).toBe(0);

    const again = await request(app).post(`/api/bookings/${id}/review`).set("Cookie", as(ctx, "customer")).send({ rating: 4 });
    expect(again.status).toBe(201);
  });

  it("shows the provider's reply publicly, and keeps each side to its own part", async () => {
    const ctx = await marketplace();
    const id = await completedBooking(ctx);
    const stranger = await signUp(app, "CUSTOMER", "Sam Stranger");
    const noReview = await request(app).put(`/api/bookings/${id}/review/reply`).set("Cookie", as(ctx, "provider")).send({ reply: "Hi" });
    expect(noReview.status).toBe(404);
    await request(app).post(`/api/bookings/${id}/review`).set("Cookie", as(ctx, "customer")).send({ rating: 3, comment: "Late" });

    const replied = await request(app)
      .put(`/api/bookings/${id}/review/reply`)
      .set("Cookie", as(ctx, "provider"))
      .send({ reply: "  Sorry about the wait, the van broke down.  " });
    expect(replied.status).toBe(200);
    expect(replied.body.data).toMatchObject({
      canEditReview: false,
      canReplyToReview: true,
      review: { reply: "Sorry about the wait, the van broke down." },
    });
    const [listed] = (await request(app).get(`/api/providers/${ctx.service.provider.id}/reviews`)).body.data.items;
    expect(listed).toMatchObject({ comment: "Late", reply: "Sorry about the wait, the van broke down." });
    expect(listed.repliedAt).toEqual(expect.any(String));

    const statuses = await Promise.all([
      request(app).put(`/api/bookings/${id}/review/reply`).set("Cookie", as(ctx, "customer")).send({ reply: "Me" }),
      request(app).patch(`/api/bookings/${id}/review`).set("Cookie", as(ctx, "provider")).send({ rating: 5 }),
      request(app).delete(`/api/bookings/${id}/review`).set("Cookie", as(ctx, "provider")),
      request(app).put(`/api/bookings/${id}/review/reply`).set("Cookie", stranger.cookie).send({ reply: "Hi" }),
      request(app).patch(`/api/bookings/${id}/review`).set("Cookie", stranger.cookie).send({ rating: 5 }),
      request(app).put(`/api/bookings/${id}/review/reply`).set("Cookie", as(ctx, "provider")).send({ reply: "   " }),
      request(app).patch(`/api/bookings/${id}/review`).set("Cookie", as(ctx, "customer")).send({ rating: 0 }),
    ]).then((responses) => responses.map((r) => r.status));
    expect(statuses).toEqual([403, 403, 403, 404, 404, 400, 400]);

    const removed = await request(app).delete(`/api/bookings/${id}/review/reply`).set("Cookie", as(ctx, "provider"));
    expect(removed.body.data.review).toMatchObject({ reply: null, repliedAt: null });
  });

  it("keeps both an edit and a reply made at the same moment", async () => {
    const ctx = await marketplace();
    const id = await completedBooking(ctx);
    await request(app).post(`/api/bookings/${id}/review`).set("Cookie", as(ctx, "customer")).send({ rating: 3 });

    const [edit, reply] = await Promise.all([
      request(app).patch(`/api/bookings/${id}/review`).set("Cookie", as(ctx, "customer")).send({ rating: 5, comment: "Fixed it" }),
      request(app).put(`/api/bookings/${id}/review/reply`).set("Cookie", as(ctx, "provider")).send({ reply: "Glad to help" }),
    ]);
    expect([edit.status, reply.status]).toEqual([200, 200]);
    const saved = await prisma.review.findUniqueOrThrow({ where: { bookingId: id } });
    expect(saved).toMatchObject({ rating: 5, comment: "Fixed it", reply: "Glad to help" });
  });
});

describe("home page highlights", () => {
  it("are all zero on an empty marketplace", async () => {
    const res = await request(app).get("/api/highlights");
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      averageRating: 0,
      reviewsCount: 0,
      completedJobs: 0,
      providersCount: 0,
      roomsCount: 0,
      recentReviews: [],
    });
  });

  it("come from real rows, and quote only good reviews with a comment", async () => {
    const ctx = await marketplace();
    const bookings = [await completedBooking(ctx), await completedBooking(ctx), await completedBooking(ctx)];
    const review = (id: string, body: object) =>
      request(app).post(`/api/bookings/${id}/review`).set("Cookie", ctx.customer.cookie).send(body);
    await review(bookings[0], { rating: 5, comment: "Spotless windows." });
    await review(bookings[1], { rating: 2, comment: "Late and rushed." });
    await review(bookings[2], { rating: 5 });

    const { data } = (await request(app).get("/api/highlights")).body;
    expect(data).toMatchObject({ averageRating: 4, reviewsCount: 3, completedJobs: 3, providersCount: 1 });
    expect(data.recentReviews).toHaveLength(1);
    expect(data.recentReviews[0]).toMatchObject({
      comment: "Spotless windows.",
      customerName: "Cam C.",
      providerName: "Pat Provider",
      serviceName: "Window washing",
    });
  });
});
