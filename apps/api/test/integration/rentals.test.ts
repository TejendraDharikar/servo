import { beforeEach, describe, expect, it } from "vitest";
import { pino } from "pino";
import { buildApp, prisma, request, resetDatabase, signUp } from "./helpers.js";

const app = buildApp();

beforeEach(resetDatabase);

/** "YYYY-MM-DD", `days` from today (UTC). */
const day = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

const ADDRESS = "14 Linden Court, Flat 2";

async function becomeHost(cookie: string) {
  const res = await request(app)
    .put("/api/hosting/profile")
    .set("Cookie", cookie)
    .send({ about: "I work from home and keep a quiet, tidy flat.", phone: "+1 555 0100" });
  expect(res.status).toBe(200);
  return res.body.data;
}

async function listRoom(cookie: string, overrides: Record<string, unknown> = {}) {
  const res = await request(app)
    .post("/api/hosting/listings")
    .set("Cookie", cookie)
    .send({
      title: "Bright room by the park",
      description: "A sunny double room with a desk, five minutes from the station.",
      area: "Riverside",
      address: ADDRESS,
      roomType: "PRIVATE_ROOM",
      stayType: "NIGHTLY",
      price: 45,
      deposit: 100,
      availableFrom: day(0),
      minStay: 2,
      furnished: true,
      ...overrides,
    });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body.data;
}

/** A host (who is a provider: any account can host) with one nightly room, and two renters. */
async function rentals() {
  const host = await signUp(app, "PROVIDER", "Hana Host");
  const renter = await signUp(app, "CUSTOMER", "Remy Renter");
  const other = await signUp(app, "CUSTOMER", "Olive Other");
  await becomeHost(host.cookie);
  const room = await listRoom(host.cookie);
  return { host, renter, other, room };
}

const ask = (cookie: string, listingId: string, startDate: string, endDate: string) =>
  request(app).post("/api/rentals").set("Cookie", cookie).send({ listingId, startDate, endDate, message: "Hi!" });

const act = (cookie: string, id: string, action: string) =>
  request(app).patch(`/api/rentals/${id}`).set("Cookie", cookie).send({ action });

describe("hosting", () => {
  it("needs a host profile, with a phone number, before listing a room", async () => {
    const user = await signUp(app, "CUSTOMER");
    const early = await request(app)
      .post("/api/hosting/listings")
      .set("Cookie", user.cookie)
      .send({ title: "Too soon" });
    expect(early.status).toBe(400); // fields are checked first

    const noProfile = await request(app).get("/api/hosting/profile").set("Cookie", user.cookie);
    expect(noProfile.body.data).toBeNull();

    const badPhone = await request(app)
      .put("/api/hosting/profile")
      .set("Cookie", user.cookie)
      .send({ about: "I work from home and keep a quiet, tidy flat.", phone: "call me" });
    expect(badPhone.status).toBe(400);

    const profile = await becomeHost(user.cookie);
    expect(profile).toMatchObject({ phone: "+1 555 0100", isVerified: false, listingsCount: 0 });
    const room = await listRoom(user.cookie);
    expect(room).toMatchObject({ address: ADDRESS, pendingRequests: 0, isActive: true, price: 45 });
  });

  it("refuses to list without a host profile", async () => {
    const user = await signUp(app, "CUSTOMER");
    const res = await request(app)
      .post("/api/hosting/listings")
      .set("Cookie", user.cookie)
      .send({
        title: "Bright room by the park",
        description: "A sunny double room with a desk, five minutes from the station.",
        area: "Riverside",
        address: ADDRESS,
        roomType: "PRIVATE_ROOM",
        stayType: "MONTHLY",
        price: 650,
        availableFrom: day(0),
        minStay: 1,
      });
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/host profile/);
  });

  it("lets only the owner edit a room, and keeps rooms with requests from being deleted", async () => {
    const { host, renter, other, room } = await rentals();
    await becomeHost(other.cookie);

    const stranger = await request(app)
      .patch(`/api/hosting/listings/${room.id}`)
      .set("Cookie", other.cookie)
      .send({ price: 1 });
    expect(stranger.status).toBe(404);

    expect((await ask(renter.cookie, room.id, day(3), day(5))).status).toBe(201);
    const del = await request(app).delete(`/api/hosting/listings/${room.id}`).set("Cookie", host.cookie);
    expect(del.status).toBe(409);

    const hidden = await request(app)
      .patch(`/api/hosting/listings/${room.id}`)
      .set("Cookie", host.cookie)
      .send({ isActive: false });
    expect(hidden.body.data).toMatchObject({ isActive: false, pendingRequests: 1 });
    expect((await request(app).get(`/api/rooms/${room.id}`)).status).toBe(404);
    expect((await request(app).get(`/api/rooms/${room.id}`).set("Cookie", host.cookie)).status).toBe(200);
  });

  it("keeps up to 8 photos in the host's order, the first as the cover", async () => {
    const host = await signUp(app, "CUSTOMER", "Hana Host");
    await becomeHost(host.cookie);
    const photo = (n: number) => `https://cdn.example.com/room-${n}.jpg`;
    const room = await listRoom(host.cookie, { photos: [photo(1), photo(2), photo(3)] });
    expect(room).toMatchObject({ photoUrl: photo(1), photos: [photo(1), photo(2), photo(3)] });

    const edit = (body: object) => request(app).patch(`/api/hosting/listings/${room.id}`).set("Cookie", host.cookie).send(body);
    expect((await edit({ photos: [photo(3), photo(1)] })).body.data).toMatchObject({ photoUrl: photo(3), photos: [photo(3), photo(1)] });
    const pub = (await request(app).get(`/api/rooms/${room.id}`)).body.data;
    expect(pub).toMatchObject({ photoUrl: photo(3), photos: [photo(3), photo(1)] });
    expect((await request(app).get("/api/rooms")).body.data.items[0].photoUrl).toBe(photo(3));

    const tooMany = await edit({ photos: Array.from({ length: 9 }, (_, i) => photo(i)) });
    expect(tooMany.status).toBe(400);
    expect(JSON.stringify(tooMany.body)).toContain("up to 8 photos");
    expect((await edit({ photos: [photo(1), photo(1)] })).status).toBe(400);
    expect((await edit({ photos: ["javascript:alert(1)"] })).status).toBe(400);
    expect((await edit({ photos: photo(1) })).status).toBe(400);

    // Older clients send one photoUrl: it replaces the cover and keeps the rest.
    expect((await edit({ photoUrl: photo(5) })).body.data.photos).toEqual([photo(5), photo(1)]);
    expect((await edit({ photoUrl: null })).body.data).toMatchObject({ photoUrl: photo(1), photos: [photo(1)] });
    expect((await edit({ photos: [] })).body.data).toMatchObject({ photoUrl: null, photos: [] });
    const legacy = await listRoom(host.cookie, { title: "Quiet attic room", photoUrl: photo(7) });
    expect(legacy.photos).toEqual([photo(7)]);
  });
});

describe("rooms", () => {
  it("searches active rooms by area, stay type and price, without the address", async () => {
    const { host, room } = await rentals();
    await listRoom(host.cookie, { title: "Studio flat", area: "Old Town", stayType: "MONTHLY", price: 900, minStay: 3 });

    const all = await request(app).get("/api/rooms");
    expect(all.body.data.total).toBe(2);
    expect(JSON.stringify(all.body.data)).not.toContain(ADDRESS);

    const riverside = await request(app).get("/api/rooms").query({ area: "river", stayType: "NIGHTLY", maxPrice: 50 });
    expect(riverside.body.data.items.map((r: { id: string }) => r.id)).toEqual([room.id]);
    expect(riverside.body.data.items[0].host).toMatchObject({ name: "Hana Host", isVerified: false });

    const later = await request(app).get("/api/rooms").query({ moveIn: day(-1) });
    expect(later.body.data.total).toBe(0);
  });
});

describe("stays", () => {
  it("hides the address and phone numbers until the host accepts", async () => {
    const { host, renter, room } = await rentals();
    const asked = await ask(renter.cookie, room.id, day(3), day(6));
    expect(asked.status).toBe(201);
    expect(asked.body.data).toMatchObject({
      status: "PENDING",
      units: 3,
      total: 135,
      address: null,
      host: { name: "Hana Host", phone: null },
      viewerRole: "renter",
      allowedActions: ["cancel"],
    });

    const hostView = await request(app).get(`/api/rentals/${asked.body.data.id}`).set("Cookie", host.cookie);
    expect(hostView.body.data).toMatchObject({ address: ADDRESS, viewerRole: "host", renter: { phone: null } });

    const accepted = await act(host.cookie, asked.body.data.id, "accept");
    expect(accepted.status).toBe(200);

    const renterView = await request(app).get(`/api/rentals/${asked.body.data.id}`).set("Cookie", renter.cookie);
    expect(renterView.body.data).toMatchObject({ status: "ACCEPTED", address: ADDRESS, host: { phone: "+1 555 0100" } });

    const hostList = await request(app).get("/api/rentals").query({ as: "host", scope: "upcoming" }).set("Cookie", host.cookie);
    expect(hostList.body.data.items.map((r: { id: string }) => r.id)).toEqual([asked.body.data.id]);
  });

  it("keeps the price, deposit and house rules the renter saw, even if the host edits the room", async () => {
    const { host, renter, room } = await rentals();
    await request(app)
      .patch(`/api/hosting/listings/${room.id}`)
      .set("Cookie", host.cookie)
      .send({ houseRules: "No parties." });
    const asked = await ask(renter.cookie, room.id, day(5), day(8));
    expect(asked.status).toBe(201);

    const edit = await request(app)
      .patch(`/api/hosting/listings/${room.id}`)
      .set("Cookie", host.cookie)
      .send({ price: 60, deposit: 500, houseRules: "No guests at all." });
    expect(edit.status).toBe(200);

    const stay = await request(app).get(`/api/rentals/${asked.body.data.id}`).set("Cookie", renter.cookie);
    expect(stay.body.data).toMatchObject({ price: 45, total: 135, deposit: 100, houseRules: "No parties." });
  });

  it("refuses your own room, and hides stays from everyone else", async () => {
    const { host, renter, other, room } = await rentals();
    expect((await ask(host.cookie, room.id, day(3), day(6))).status).toBe(403);

    const asked = await ask(renter.cookie, room.id, day(3), day(6));
    expect((await request(app).get(`/api/rentals/${asked.body.data.id}`).set("Cookie", other.cookie)).status).toBe(404);
    expect((await act(other.cookie, asked.body.data.id, "cancel")).status).toBe(404);
    expect((await act(renter.cookie, asked.body.data.id, "accept")).status).toBe(403);
  });

  it("checks dates against the room's rules", async () => {
    const { renter, room } = await rentals();
    const tooShort = await ask(renter.cookie, room.id, day(3), day(4));
    expect(tooShort.status).toBe(400);
    expect(tooShort.body.message).toMatch(/minimum stay is 2 nights/);

    const badDate = await ask(renter.cookie, room.id, "2026-02-30", day(4));
    expect(badDate.status).toBe(400);
  });

  it("never holds the same nights for two renters", async () => {
    const { host, renter, other, room } = await rentals();
    const first = await ask(renter.cookie, room.id, day(3), day(6));
    const second = await ask(other.cookie, room.id, day(5), day(8));
    expect(second.status).toBe(201); // both can ask while nothing is accepted

    // Accepting both at once: only one can win.
    const results = await Promise.all([
      act(host.cookie, first.body.data.id, "accept"),
      act(host.cookie, second.body.data.id, "accept"),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);

    // New requests for held nights are refused; the move-out day is free.
    const third = await signUp(app, "CUSTOMER");
    const winner = results[0].status === 200 ? first : second;
    const { startDate, endDate } = winner.body.data;
    expect((await ask(third.cookie, room.id, startDate, endDate)).status).toBe(409);
    const after = await ask(third.cookie, room.id, endDate, day(12));
    expect(after.status).toBe(201);
  });

  it("only lets the host start a stay once it begins", async () => {
    const { host, renter, room } = await rentals();
    const later = await ask(renter.cookie, room.id, day(10), day(12));
    await act(host.cookie, later.body.data.id, "accept");
    const early = await act(host.cookie, later.body.data.id, "start");
    expect(early.status).toBe(409);

    const today = await ask(renter.cookie, room.id, day(0), day(2));
    await act(host.cookie, today.body.data.id, "accept");
    expect((await act(host.cookie, today.body.data.id, "start")).body.data.status).toBe("ACTIVE");
    const ended = await act(host.cookie, today.body.data.id, "end");
    expect(ended.body.data).toMatchObject({ status: "ENDED", allowedActions: [] });

    const past = await request(app).get("/api/rentals").query({ scope: "past" }).set("Cookie", renter.cookie);
    expect(past.body.data.items.map((r: { id: string }) => r.id)).toEqual([today.body.data.id]);
  });
});

/** A nightly stay from today that the host has accepted, started and ended. */
async function endedStay() {
  const ctx = await rentals();
  const asked = await ask(ctx.renter.cookie, ctx.room.id, day(0), day(2));
  for (const action of ["accept", "start", "end"]) {
    expect((await act(ctx.host.cookie, asked.body.data.id, action)).status).toBe(200);
  }
  return { ...ctx, stayId: asked.body.data.id as string };
}

const review = (cookie: string, id: string, rating: number, comment?: string) =>
  request(app).post(`/api/rentals/${id}/review`).set("Cookie", cookie).send({ rating, comment });

const getStay = (cookie: string, id: string) => request(app).get(`/api/rentals/${id}`).set("Cookie", cookie);

describe("stay reviews", () => {
  it("keeps each review hidden from the other side until both have reviewed", async () => {
    const { host, renter, room, stayId } = await endedStay();
    const before = await getStay(renter.cookie, stayId);
    expect(before.body.data).toMatchObject({ canReview: true, myReview: null, theirReview: null });
    expect(before.body.data.reviewDeadline).toBeTruthy();

    const first = await review(renter.cookie, stayId, 4, "Quiet and clean.");
    expect(first.status).toBe(201);
    expect(first.body.message).toMatch(/hidden until the other side reviews/);
    expect(first.body.data).toMatchObject({ canReview: false, myReview: { rating: 4 }, theirReview: null });

    const hostView = await getStay(host.cookie, stayId);
    expect(hostView.body.data).toMatchObject({ canReview: true, theirReview: null });
    expect((await request(app).get(`/api/rooms/${room.id}`)).body.data).toMatchObject({ rating: 0, reviewsCount: 0 });

    const second = await review(host.cookie, stayId, 5, "A model guest.");
    expect(second.body.data.theirReview).toMatchObject({ rating: 4, comment: "Quiet and clean." });
    const renterView = await getStay(renter.cookie, stayId);
    expect(renterView.body.data.theirReview).toMatchObject({ rating: 5, comment: "A model guest." });

    const roomNow = await request(app).get(`/api/rooms/${room.id}`);
    expect(roomNow.body.data).toMatchObject({ rating: 4, reviewsCount: 1, host: { rating: 4, reviewsCount: 1 } });
    const roomReviews = await request(app).get(`/api/rooms/${room.id}/reviews`);
    expect(roomReviews.body.data.items).toEqual([
      expect.objectContaining({ rating: 4, comment: "Quiet and clean.", authorName: "Remy R.", stayedFrom: day(0) }),
    ]);
    // The host's review of the renter isn't part of the room's reviews.
    expect(JSON.stringify(roomReviews.body.data)).not.toContain("model guest");
  });

  it("publishes a one-sided review once the window closes, and then stops new ones", async () => {
    const { host, renter, room, stayId } = await endedStay();
    await review(renter.cookie, stayId, 2, "Noisy street.");
    // Pretend the stay ended 15 days ago: the renter's review was due to publish a day ago.
    const longAgo = new Date(Date.now() - 15 * 86_400_000);
    await prisma.rentalRequest.update({ where: { id: stayId }, data: { endedAt: longAgo } });
    await prisma.stayReview.updateMany({
      where: { rentalId: stayId },
      data: { publishedAt: new Date(longAgo.getTime() + 14 * 86_400_000) },
    });

    const hostView = await getStay(host.cookie, stayId);
    expect(hostView.body.data).toMatchObject({ canReview: false, theirReview: { rating: 2 } });
    const late = await review(host.cookie, stayId, 1);
    expect(late.status).toBe(409);
    expect(late.body.message).toMatch(/time to review this stay is over/);
    expect((await request(app).get(`/api/rooms/${room.id}`)).body.data.reviewsCount).toBe(1);
  });

  it("publishes both when both sides post at the same moment", async () => {
    const { host, renter, stayId } = await endedStay();
    const results = await Promise.all([review(renter.cookie, stayId, 5), review(host.cookie, stayId, 5)]);
    expect(results.map((r) => r.status)).toEqual([201, 201]);
    expect((await getStay(renter.cookie, stayId)).body.data.theirReview).not.toBeNull();
    expect((await getStay(host.cookie, stayId)).body.data.theirReview).not.toBeNull();
  });

  it("allows one review per side, only after the stay ends, and only for its two people", async () => {
    const { host, renter, other, room, stayId } = await endedStay();
    expect((await review(other.cookie, stayId, 5)).status).toBe(404);
    expect((await review(renter.cookie, stayId, 6)).status).toBe(400);
    expect((await review(renter.cookie, stayId, 5)).status).toBe(201);
    expect((await review(renter.cookie, stayId, 5)).status).toBe(409);

    const open = await ask(renter.cookie, room.id, day(5), day(7));
    await act(host.cookie, open.body.data.id, "accept");
    const early = await review(renter.cookie, open.body.data.id, 5);
    expect(early.status).toBe(409);
    expect(early.body.message).toMatch(/once the host has ended it/);
  });

  it("shows other hosts what was said about a renter", async () => {
    const { host, renter, stayId } = await endedStay();
    await review(host.cookie, stayId, 5, "Left it spotless.");
    await review(renter.cookie, stayId, 4);

    const secondHost = await signUp(app, "CUSTOMER", "Sam Second");
    await becomeHost(secondHost.cookie);
    const otherRoom = await listRoom(secondHost.cookie, { title: "Attic room with skylight" });
    const asked = await ask(renter.cookie, otherRoom.id, day(3), day(5));

    const forHost = await getStay(secondHost.cookie, asked.body.data.id);
    expect(forHost.body.data.renterReputation).toMatchObject({
      rating: 5,
      reviewsCount: 1,
      staysCount: 1,
      recent: [{ rating: 5, comment: "Left it spotless.", hostName: "Hana H." }],
    });
    // The renter doesn't get the reputation block on their own view.
    expect((await getStay(renter.cookie, asked.body.data.id)).body.data.renterReputation).toBeUndefined();
  });
});

describe("reporting a room", () => {
  const report = (cookie: string | null, roomId: string, body: Record<string, unknown>) => {
    const req = request(app).post(`/api/rooms/${roomId}/report`);
    return (cookie ? req.set("Cookie", cookie) : req).send(body);
  };

  it("lets signed-in people report a room once, without telling the host who", async () => {
    const { host, renter, room } = await rentals();
    expect((await report(null, room.id, { reason: "SCAM" })).status).toBe(401);

    const before = await request(app).get(`/api/rooms/${room.id}`).set("Cookie", renter.cookie);
    expect(before.body.data.reportedByMe).toBe(false);

    const filed = await report(renter.cookie, room.id, { reason: "SCAM", details: "Asked me to pay by gift card." });
    expect(filed.status).toBe(201);
    expect((await report(renter.cookie, room.id, { reason: "UNSAFE" })).status).toBe(409);

    const after = await request(app).get(`/api/rooms/${room.id}`).set("Cookie", renter.cookie);
    expect(after.body.data.reportedByMe).toBe(true);
    expect((await request(app).get(`/api/rooms/${room.id}`)).body.data.reportedByMe).toBeUndefined();

    // Nothing about reports reaches the host.
    const hostViews = await Promise.all([
      request(app).get("/api/hosting/listings").set("Cookie", host.cookie),
      request(app).get(`/api/rooms/${room.id}`).set("Cookie", host.cookie),
    ]);
    for (const res of hostViews) expect(JSON.stringify(res.body)).not.toMatch(/gift card|Remy|SCAM/);
    expect(hostViews[1].body.data.reportedByMe).toBe(false);
    expect(await prisma.listingReport.count({ where: { listingId: room.id, status: "OPEN" } })).toBe(1);
  });

  it("checks the reason, and refuses your own room and hidden rooms", async () => {
    const { host, renter, room } = await rentals();
    expect((await report(renter.cookie, room.id, { reason: "BORING" })).status).toBe(400);
    const other = await report(renter.cookie, room.id, { reason: "OTHER" });
    expect(other.status).toBe(400);
    expect(other.body.message).toMatch(/Tell us what's wrong/);
    expect((await report(host.cookie, room.id, { reason: "SCAM" })).status).toBe(403);

    await request(app).patch(`/api/hosting/listings/${room.id}`).set("Cookie", host.cookie).send({ isActive: false });
    expect((await report(renter.cookie, room.id, { reason: "SCAM" })).status).toBe(404);
  });

  it("flags a room in the logs once three people have reported it", async () => {
    const lines: string[] = [];
    const logger = pino({ level: "warn" }, { write: (line: string) => lines.push(line) });
    const loggedApp = buildApp({ overrides: { logger } });
    const { room } = await rentals();
    const flagged = () => lines.filter((l) => l.includes("Room has several open reports"));

    for (let i = 1; i <= 3; i++) {
      const reporter = await signUp(app, "CUSTOMER", `Reporter ${i}`);
      const res = await request(loggedApp)
        .post(`/api/rooms/${room.id}/report`)
        .set("Cookie", reporter.cookie)
        .send({ reason: "MISLEADING" });
      expect(res.status).toBe(201);
      expect(flagged()).toHaveLength(i < 3 ? 0 : 1);
    }
    expect(JSON.parse(flagged()[0])).toMatchObject({ listingId: room.id, openReports: 3 });
  });
});
