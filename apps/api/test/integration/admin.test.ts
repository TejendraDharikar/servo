import { beforeEach, describe, expect, it } from "vitest";
import { buildApp, createCategory, prisma, request, resetDatabase, signUp } from "./helpers.js";

const app = buildApp();

beforeEach(resetDatabase);

const day = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

/** Admins can't sign up: promote an account in the database, then sign in again for an admin session. */
async function signUpAdmin(name = "Ada Admin") {
  const account = await signUp(app, "CUSTOMER", name);
  await prisma.user.update({ where: { email: account.email }, data: { role: "ADMIN" } });
  const res = await request(app).post("/api/auth/login").send({ email: account.email, password: "password123" });
  expect(res.status).toBe(200);
  const cookie = res.headers["set-cookie"]?.[0]?.split(";")[0] as string;
  return { ...account, cookie };
}

async function hostWithRoom(name = "Hana Host") {
  const host = await signUp(app, "CUSTOMER", name);
  const profile = await request(app)
    .put("/api/hosting/profile")
    .set("Cookie", host.cookie)
    .send({ about: "I work from home and keep a quiet, tidy flat.", phone: "+1 555 0100" });
  expect(profile.status).toBe(200);
  const room = await listRoom(host.cookie);
  return { ...host, hostId: profile.body.data.id as string, room };
}

async function listRoom(cookie: string, title = "Bright room by the park") {
  const res = await request(app)
    .post("/api/hosting/listings")
    .set("Cookie", cookie)
    .send({
      title,
      description: "A sunny double room with a desk, five minutes from the station.",
      area: "Riverside",
      address: "14 Linden Court, Flat 2",
      roomType: "PRIVATE_ROOM",
      stayType: "NIGHTLY",
      price: 45,
      availableFrom: day(0),
      minStay: 2,
    });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body.data as { id: string };
}

const report = (cookie: string, listingId: string, reason = "SCAM", details: string | null = null) =>
  request(app).post(`/api/rooms/${listingId}/report`).set("Cookie", cookie).send({ reason, details });

const ask = (cookie: string, listingId: string, from = 5, to = 8) =>
  request(app).post("/api/rentals").set("Cookie", cookie).send({ listingId, startDate: day(from), endDate: day(to) });

describe("admin access", () => {
  it("is for admins only", async () => {
    const anon = await request(app).get("/api/admin/summary");
    expect(anon.status).toBe(401);
    for (const role of ["CUSTOMER", "PROVIDER"] as const) {
      const user = await signUp(app, role);
      const res = await request(app).get("/api/admin/reports").set("Cookie", user.cookie);
      expect(res.status).toBe(403);
    }
    const admin = await signUpAdmin();
    const ok = await request(app).get("/api/admin/summary").set("Cookie", admin.cookie);
    expect(ok.status).toBe(200);
    expect(ok.body.data).toEqual({
      openReports: 0,
      roomsWithOpenReports: 0,
      unverifiedHosts: 0,
      takenDownRooms: 0,
      suspendedHosts: 0,
      unverifiedProviders: 0,
    });
  });

  it("can't be granted by signing up", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "Sneaky", email: "sneaky@example.com", password: "password123", role: "ADMIN" });
    expect(res.status).toBe(400);
  });
});

describe("reports queue", () => {
  it("ranks rooms by open reports and shows the admin who reported them", async () => {
    const admin = await signUpAdmin();
    const a = await hostWithRoom("Hana Host");
    const b = await hostWithRoom("Bo Host");
    const r1 = await signUp(app, "CUSTOMER", "Remy Renter");
    const r2 = await signUp(app, "CUSTOMER", "Olive Other");
    await report(r1.cookie, a.room.id, "SCAM");
    await report(r1.cookie, b.room.id, "MISLEADING");
    await report(r2.cookie, b.room.id, "MISLEADING");

    const queue = await request(app).get("/api/admin/reports").set("Cookie", admin.cookie);
    expect(queue.status).toBe(200);
    expect(queue.body.data.total).toBe(2);
    expect(queue.body.data.items.map((i: { room: { id: string } }) => i.room.id)).toEqual([b.room.id, a.room.id]);
    expect(queue.body.data.items[0]).toMatchObject({
      openReports: 2,
      totalReports: 2,
      reasons: { MISLEADING: 2 },
      host: { name: "Bo Host", isVerified: false, suspendedAt: null },
      room: { takenDownAt: null },
    });

    const detail = await request(app).get(`/api/admin/rooms/${b.room.id}`).set("Cookie", admin.cookie);
    expect(detail.status).toBe(200);
    expect(detail.body.data.reports).toHaveLength(2);
    expect(detail.body.data.reports[0].reporter).toMatchObject({ email: expect.stringContaining("@example.com") });
    expect(detail.body.data.room).toMatchObject({ address: "14 Linden Court, Flat 2", takenDownAt: null });
    expect(detail.body.data.host).toMatchObject({ name: "Bo Host", email: b.email, openReports: 2 });

    const summary = await request(app).get("/api/admin/summary").set("Cookie", admin.cookie);
    expect(summary.body.data).toMatchObject({ openReports: 3, roomsWithOpenReports: 2, unverifiedHosts: 2 });

    const missing = await request(app).get("/api/admin/rooms/00000000-0000-0000-0000-000000000000").set("Cookie", admin.cookie);
    expect(missing.status).toBe(404);
  });

  it("dismissing clears the room from the open queue but keeps it under all", async () => {
    const admin = await signUpAdmin();
    const host = await hostWithRoom();
    const renter = await signUp(app, "CUSTOMER");
    await report(renter.cookie, host.room.id, "OTHER", "The photos are of a different flat.");

    const dismissed = await request(app)
      .post(`/api/admin/rooms/${host.room.id}/dismiss-reports`)
      .set("Cookie", admin.cookie)
      .send({ note: "Photos match the address on street view." });
    expect(dismissed.status).toBe(200);
    expect(dismissed.body.data.reports[0]).toMatchObject({ status: "DISMISSED", reviewedBy: "Ada Admin" });
    expect(dismissed.body.data.history[0]).toMatchObject({
      type: "DISMISS_REPORTS",
      adminName: "Ada Admin",
      note: "Photos match the address on street view.",
    });

    const again = await request(app).post(`/api/admin/rooms/${host.room.id}/dismiss-reports`).set("Cookie", admin.cookie);
    expect(again.status).toBe(409);

    const open = await request(app).get("/api/admin/reports").set("Cookie", admin.cookie);
    expect(open.body.data.items).toHaveLength(0);
    const all = await request(app).get("/api/admin/reports?filter=all").set("Cookie", admin.cookie);
    expect(all.body.data.items[0]).toMatchObject({ openReports: 0, totalReports: 1 });

    // The room is still public: dismissing changes nothing for renters.
    expect((await request(app).get(`/api/rooms/${host.room.id}`)).status).toBe(200);
  });
});

describe("taking a room down", () => {
  it("hides it everywhere public, cancels pending requests, and tells the host why", async () => {
    const admin = await signUpAdmin();
    const host = await hostWithRoom();
    const renter = await signUp(app, "CUSTOMER");
    const other = await signUp(app, "CUSTOMER");
    await report(other.cookie, host.room.id);
    const pending = await ask(renter.cookie, host.room.id);
    expect(pending.status).toBe(201);

    const noReason = await request(app).post(`/api/admin/rooms/${host.room.id}/suspend`).set("Cookie", admin.cookie).send({});
    expect(noReason.status).toBe(400);

    const reason = "Several renters were asked to pay a deposit by gift card.";
    const down = await request(app)
      .post(`/api/admin/rooms/${host.room.id}/suspend`)
      .set("Cookie", admin.cookie)
      .send({ reason });
    expect(down.status).toBe(200);
    expect(down.body.data.room).toMatchObject({ takenDown: true, takenDownReason: reason });
    expect(down.body.data.reports[0].status).toBe("RESOLVED");
    expect(down.body.data.history[0]).toMatchObject({ type: "SUSPEND_ROOM", note: reason });

    // Gone for the public, the renter and reporters.
    expect((await request(app).get(`/api/rooms/${host.room.id}`)).status).toBe(404);
    expect((await request(app).get(`/api/rooms/${host.room.id}/reviews`)).status).toBe(404);
    expect((await request(app).get("/api/rooms")).body.data.total).toBe(0);
    expect((await ask(renter.cookie, host.room.id, 10, 12)).status).toBe(404);
    expect((await report(renter.cookie, host.room.id)).status).toBe(404);

    // The pending request was cancelled.
    const stay = await request(app).get(`/api/rentals/${pending.body.data.id}`).set("Cookie", renter.cookie);
    expect(stay.body.data.status).toBe("CANCELLED");

    // The host still sees it, with the reason, and can't switch it back on themselves.
    const own = await request(app).get(`/api/hosting/listings/${host.room.id}`).set("Cookie", host.cookie);
    expect(own.body.data).toMatchObject({ takenDown: true, takenDownReason: reason, isActive: true });
    const asHost = await request(app).get(`/api/rooms/${host.room.id}`).set("Cookie", host.cookie);
    expect(asHost.status).toBe(200);
    await request(app).patch(`/api/hosting/listings/${host.room.id}`).set("Cookie", host.cookie).send({ isActive: true });
    expect((await request(app).get(`/api/rooms/${host.room.id}`)).status).toBe(404);

    const twice = await request(app)
      .post(`/api/admin/rooms/${host.room.id}/suspend`)
      .set("Cookie", admin.cookie)
      .send({ reason });
    expect(twice.status).toBe(409);

    const restored = await request(app).post(`/api/admin/rooms/${host.room.id}/restore`).set("Cookie", admin.cookie);
    expect(restored.status).toBe(200);
    expect(restored.body.data.room).toMatchObject({ takenDown: false, takenDownReason: null });
    expect((await request(app).get(`/api/rooms/${host.room.id}`)).status).toBe(200);
    expect((await request(app).post(`/api/admin/rooms/${host.room.id}/restore`).set("Cookie", admin.cookie)).status).toBe(409);
  });

  it("stops the host accepting a request on a room that was taken down", async () => {
    const host = await hostWithRoom();
    const renter = await signUp(app, "CUSTOMER");
    const pending = await ask(renter.cookie, host.room.id);
    // As if the takedown landed between the request and the host's accept.
    await prisma.roomListing.update({ where: { id: host.room.id }, data: { suspendedAt: new Date(), suspensionReason: "x" } });
    const accept = await request(app)
      .patch(`/api/rentals/${pending.body.data.id}`)
      .set("Cookie", host.cookie)
      .send({ action: "accept" });
    expect(accept.status).toBe(409);
  });

  it("won't let an admin moderate their own room", async () => {
    const admin = await signUpAdmin();
    await request(app)
      .put("/api/hosting/profile")
      .set("Cookie", admin.cookie)
      .send({ about: "I host now and then when I travel.", phone: "+1 555 0101" });
    const room = await listRoom(admin.cookie);
    const res = await request(app)
      .post(`/api/admin/rooms/${room.id}/suspend`)
      .set("Cookie", admin.cookie)
      .send({ reason: "Testing my own room here." });
    expect(res.status).toBe(409);
  });
});

describe("hosts", () => {
  it("lists hosts waiting for verification, and verifying shows on their rooms", async () => {
    const admin = await signUpAdmin();
    const first = await hostWithRoom("Hana Host");
    await hostWithRoom("Bo Host");

    const waiting = await request(app).get("/api/admin/hosts").set("Cookie", admin.cookie);
    expect(waiting.status).toBe(200);
    expect(waiting.body.data.items.map((h: { name: string }) => h.name)).toEqual(["Hana Host", "Bo Host"]);
    expect(waiting.body.data.items[0]).toMatchObject({ email: first.email, phone: "+1 555 0100", listingsCount: 1 });

    const search = await request(app).get("/api/admin/hosts?filter=all&query=bo%20h").set("Cookie", admin.cookie);
    expect(search.body.data.items).toHaveLength(1);

    const verified = await request(app)
      .post(`/api/admin/hosts/${first.hostId}/verify`)
      .set("Cookie", admin.cookie)
      .send({ note: "Checked ID and a utility bill." });
    expect(verified.status).toBe(200);
    expect(verified.body.data.host).toMatchObject({ isVerified: true, verifiedAt: expect.any(String) });
    expect(verified.body.data.history[0]).toMatchObject({ type: "VERIFY_HOST", note: "Checked ID and a utility bill." });

    const room = await request(app).get(`/api/rooms/${first.room.id}`);
    expect(room.body.data.host.isVerified).toBe(true);
    expect((await request(app).get(`/api/hosting/profile`).set("Cookie", first.cookie)).body.data.isVerified).toBe(true);

    expect((await request(app).post(`/api/admin/hosts/${first.hostId}/verify`).set("Cookie", admin.cookie)).status).toBe(409);
    const list = await request(app).get("/api/admin/hosts?filter=verified").set("Cookie", admin.cookie);
    expect(list.body.data.items.map((h: { id: string }) => h.id)).toEqual([first.hostId]);

    const unverified = await request(app).post(`/api/admin/hosts/${first.hostId}/unverify`).set("Cookie", admin.cookie);
    expect(unverified.body.data.host).toMatchObject({ isVerified: false, verifiedAt: null });
  });

  it("suspending hosting hides every room and blocks listing and accepting until restored", async () => {
    const admin = await signUpAdmin();
    const host = await hostWithRoom();
    const second = await listRoom(host.cookie, "Small single room");
    const renter = await signUp(app, "CUSTOMER");
    const pending = await ask(renter.cookie, host.room.id);
    await report(renter.cookie, second.id, "UNSAFE");

    const reason = "We received reports that these rooms don't exist.";
    const res = await request(app).post(`/api/admin/hosts/${host.hostId}/suspend`).set("Cookie", admin.cookie).send({ reason });
    expect(res.status).toBe(200);
    expect(res.body.data.host).toMatchObject({ suspensionReason: reason, openReports: 0 });
    expect(res.body.data.rooms).toHaveLength(2);

    expect((await request(app).get("/api/rooms")).body.data.total).toBe(0);
    expect((await request(app).get(`/api/rooms/${second.id}`)).status).toBe(404);
    const stay = await request(app).get(`/api/rentals/${pending.body.data.id}`).set("Cookie", renter.cookie);
    expect(stay.body.data.status).toBe("CANCELLED");

    // The host sees why, and can't list or edit rooms.
    const profile = await request(app).get("/api/hosting/profile").set("Cookie", host.cookie);
    expect(profile.body.data).toMatchObject({ suspensionReason: reason, suspendedAt: expect.any(String) });
    const listings = await request(app).get("/api/hosting/listings").set("Cookie", host.cookie);
    expect(listings.body.data[0]).toMatchObject({ takenDown: true, takenDownReason: reason });
    const create = await request(app)
      .post("/api/hosting/listings")
      .set("Cookie", host.cookie)
      .send({
        title: "Another room",
        description: "A sunny double room with a desk, five minutes from the station.",
        area: "Riverside",
        address: "14 Linden Court, Flat 3",
        roomType: "PRIVATE_ROOM",
        stayType: "NIGHTLY",
        price: 45,
        availableFrom: day(0),
        minStay: 2,
      });
    expect(create.status).toBe(403);
    const edit = await request(app).patch(`/api/hosting/listings/${second.id}`).set("Cookie", host.cookie).send({ price: 50 });
    expect(edit.status).toBe(403);

    const verifyWhileSuspended = await request(app).post(`/api/admin/hosts/${host.hostId}/verify`).set("Cookie", admin.cookie);
    expect(verifyWhileSuspended.status).toBe(409);

    const suspended = await request(app).get("/api/admin/hosts?filter=suspended").set("Cookie", admin.cookie);
    expect(suspended.body.data.total).toBe(1);

    const restored = await request(app).post(`/api/admin/hosts/${host.hostId}/restore`).set("Cookie", admin.cookie);
    expect(restored.status).toBe(200);
    expect(restored.body.data.history.map((h: { type: string }) => h.type)).toEqual(["RESTORE_HOST", "SUSPEND_HOST"]);
    expect((await request(app).get("/api/rooms")).body.data.total).toBe(2);
    expect((await request(app).patch(`/api/hosting/listings/${second.id}`).set("Cookie", host.cookie).send({ price: 50 })).status).toBe(200);
  });
});

describe("pros", () => {
  async function proWithService(name: string, categoryId: string) {
    const pro = await signUp(app, "PROVIDER", name);
    const created = await request(app)
      .post("/api/services")
      .set("Cookie", pro.cookie)
      .send({ name: `${name}'s deep clean`, categoryId, price: 80 });
    expect(created.status).toBe(201);
    return { ...pro, providerId: created.body.data.provider.id as string };
  }

  it("lists pros offering services, and verifying shows on their public profile", async () => {
    const admin = await signUpAdmin();
    const category = await createCategory();
    const pat = await proWithService("Pat Pro", category.id);
    await signUp(app, "PROVIDER", "Idle Ida"); // no services yet: nothing to verify

    expect((await request(app).get("/api/admin/providers").set("Cookie", pat.cookie)).status).toBe(403);

    const waiting = await request(app).get("/api/admin/providers").set("Cookie", admin.cookie);
    expect(waiting.status).toBe(200);
    expect(waiting.body.data.items).toHaveLength(1);
    expect(waiting.body.data.items[0]).toMatchObject({
      id: pat.providerId,
      email: pat.email,
      isVerified: false,
      servicesCount: 1,
      activeServicesCount: 1,
    });
    expect((await request(app).get("/api/admin/summary").set("Cookie", admin.cookie)).body.data.unverifiedProviders).toBe(1);

    const all = await request(app).get("/api/admin/providers?filter=all&query=ida").set("Cookie", admin.cookie);
    expect(all.body.data.items.map((p: { name: string }) => p.name)).toEqual(["Idle Ida"]);

    const detail = await request(app).get(`/api/admin/providers/${pat.providerId}`).set("Cookie", admin.cookie);
    expect(detail.body.data.services).toEqual([
      expect.objectContaining({ name: "Pat Pro's deep clean", price: 80, isActive: true, category: category.name }),
    ]);

    const verified = await request(app)
      .post(`/api/admin/providers/${pat.providerId}/verify`)
      .set("Cookie", admin.cookie)
      .send({ note: "Checked ID and trade licence." });
    expect(verified.status).toBe(200);
    expect(verified.body.data.provider).toMatchObject({ isVerified: true, verifiedAt: expect.any(String) });
    expect(verified.body.data.history[0]).toMatchObject({ type: "VERIFY_PROVIDER", note: "Checked ID and trade licence." });

    expect((await request(app).get(`/api/providers/${pat.providerId}`)).body.data.isVerified).toBe(true);
    const publicVerified = await request(app).get("/api/providers?verified=true");
    expect(publicVerified.body.data.items.map((p: { id: string }) => p.id)).toEqual([pat.providerId]);

    expect((await request(app).post(`/api/admin/providers/${pat.providerId}/verify`).set("Cookie", admin.cookie)).status).toBe(409);
    expect((await request(app).get("/api/admin/providers").set("Cookie", admin.cookie)).body.data.items).toHaveLength(0);
    expect(
      (await request(app).get("/api/admin/providers?filter=verified").set("Cookie", admin.cookie)).body.data.items,
    ).toHaveLength(1);

    const unverified = await request(app).post(`/api/admin/providers/${pat.providerId}/unverify`).set("Cookie", admin.cookie);
    expect(unverified.body.data.provider).toMatchObject({ isVerified: false, verifiedAt: null });
    expect(unverified.body.data.history.map((h: { type: string }) => h.type)).toEqual(["UNVERIFY_PROVIDER", "VERIFY_PROVIDER"]);
  });

  it("won't let an admin verify their own pro profile", async () => {
    const category = await createCategory();
    const pro = await proWithService("Pat Pro", category.id);
    await prisma.user.update({ where: { email: pro.email }, data: { role: "ADMIN" } });
    const login = await request(app).post("/api/auth/login").send({ email: pro.email, password: "password123" });
    const cookie = login.headers["set-cookie"]?.[0]?.split(";")[0] as string;
    const res = await request(app).post(`/api/admin/providers/${pro.providerId}/verify`).set("Cookie", cookie);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/verify yourself/);
  });
});
