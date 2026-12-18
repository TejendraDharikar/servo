import { beforeEach, describe, expect, it } from "vitest";
import { buildApp, createCategory, inDays, jobAt, prisma, request, resetDatabase, signUp } from "./helpers.js";

const app = buildApp();

beforeEach(resetDatabase);

const me = (cookie: string) => request(app).get("/api/auth/me").set("Cookie", cookie);
const cookieFrom = (res: { headers: Record<string, unknown> }) =>
  (res.headers["set-cookie"] as string[] | undefined)?.[0]?.split(";")[0] as string;

async function proWithService() {
  const category = await createCategory();
  const pro = await signUp(app, "PROVIDER", "Pat Pro");
  const service = await request(app)
    .post("/api/services")
    .set("Cookie", pro.cookie)
    .send({ name: "Window washing", categoryId: category.id, price: 40 });
  expect(service.status).toBe(201);
  return { ...pro, service: service.body.data as { id: string; provider: { id: string } } };
}

describe("editing your account", () => {
  it("changes name and phone, and clearing the phone is allowed unless you host", async () => {
    const user = await signUp(app, "CUSTOMER", "Cam Customer");
    const updated = await request(app)
      .patch("/api/auth/me")
      .set("Cookie", user.cookie)
      .send({ name: "Cam Carter", phone: "+1 555 0101" });
    expect(updated.status).toBe(200);
    expect(updated.body.data.user).toMatchObject({ name: "Cam Carter", phone: "+1 555 0101", email: user.email });

    const cleared = await request(app).patch("/api/auth/me").set("Cookie", user.cookie).send({ name: "Cam Carter", phone: "" });
    expect(cleared.body.data.user.phone).toBeNull();

    const bad = await request(app).patch("/api/auth/me").set("Cookie", user.cookie).send({ name: "C", phone: "call me" });
    expect(bad.status).toBe(400);

    await request(app)
      .put("/api/hosting/profile")
      .set("Cookie", user.cookie)
      .send({ about: "I keep a quiet, tidy flat near the park.", phone: "+1 555 0102" });
    const hostClears = await request(app).patch("/api/auth/me").set("Cookie", user.cookie).send({ name: "Cam", phone: null });
    expect(hostClears.status).toBe(400);
    expect(hostClears.body.message).toMatch(/Hosts need a phone number/);
  });
});

describe("changing your password", () => {
  it("signs out other devices, keeps this one signed in, and the new password works", async () => {
    const user = await signUp(app, "CUSTOMER");
    const otherDevice = cookieFrom(await request(app).post("/api/auth/login").send({ email: user.email, password: "password123" }));

    const wrong = await request(app)
      .post("/api/auth/password")
      .set("Cookie", user.cookie)
      .send({ currentPassword: "nope", newPassword: "a-new-password" });
    expect(wrong.status).toBe(400);

    const changed = await request(app)
      .post("/api/auth/password")
      .set("Cookie", user.cookie)
      .send({ currentPassword: "password123", newPassword: "a-new-password" });
    expect(changed.status).toBe(200);
    const fresh = cookieFrom(changed);

    expect((await me(fresh)).status).toBe(200);
    const ended = await me(otherDevice);
    expect(ended.status).toBe(401);
    expect(ended.body.message).toMatch(/session has ended/);
    expect((await me(user.cookie)).status).toBe(401);

    expect((await request(app).post("/api/auth/login").send({ email: user.email, password: "password123" })).status).toBe(401);
    expect((await request(app).post("/api/auth/login").send({ email: user.email, password: "a-new-password" })).status).toBe(200);
  });
});

describe("deleting your account", () => {
  it("needs the password and refuses while a booking is accepted", async () => {
    const pro = await proWithService();
    const customer = await signUp(app, "CUSTOMER");
    const booked = await request(app)
      .post("/api/bookings")
      .set("Cookie", customer.cookie)
      .send({ serviceId: pro.service.id, scheduledAt: jobAt(2), address: "12 Harbor Lane" });
    await request(app).patch(`/api/bookings/${booked.body.data.id}`).set("Cookie", pro.cookie).send({ action: "accept" });

    const noPassword = await request(app).delete("/api/auth/me").set("Cookie", customer.cookie).send({ password: "wrong" });
    expect(noPassword.status).toBe(400);

    for (const cookie of [customer.cookie, pro.cookie]) {
      const blocked = await request(app).delete("/api/auth/me").set("Cookie", cookie).send({ password: "password123" });
      expect(blocked.status).toBe(409);
      expect(blocked.body.message).toMatch(/1 booking that someone is relying on/);
    }
  });

  it("wipes personal details, ends sessions and hides the pro, but keeps the other side's history", async () => {
    const pro = await proWithService();
    const customer = await signUp(app, "CUSTOMER", "Cam Customer");
    const done = await request(app)
      .post("/api/bookings")
      .set("Cookie", customer.cookie)
      .send({ serviceId: pro.service.id, scheduledAt: jobAt(2), address: "12 Harbor Lane" });
    for (const action of ["accept", "start", "complete"]) {
      await request(app).patch(`/api/bookings/${done.body.data.id}`).set("Cookie", pro.cookie).send({ action });
    }
    await request(app)
      .post(`/api/bookings/${done.body.data.id}/review`)
      .set("Cookie", customer.cookie)
      .send({ rating: 5, comment: "Spotless." });
    const pending = await request(app)
      .post("/api/bookings")
      .set("Cookie", customer.cookie)
      .send({ serviceId: pro.service.id, scheduledAt: jobAt(5), address: "12 Harbor Lane" });

    const deleted = await request(app).delete("/api/auth/me").set("Cookie", customer.cookie).send({ password: "password123" });
    expect(deleted.status).toBe(200);
    expect(deleted.headers["set-cookie"]?.[0]).toMatch(/servo_token=;/);

    expect((await me(customer.cookie)).status).toBe(401);
    expect((await request(app).post("/api/auth/login").send({ email: customer.email, password: "password123" })).status).toBe(401);
    // The email is free again.
    const again = await request(app)
      .post("/api/auth/register")
      .send({ name: "Cam Again", email: customer.email, password: "password123" });
    expect(again.status).toBe(201);

    const row = await prisma.user.findFirstOrThrow({ where: { deletedAt: { not: null } } });
    expect(row).toMatchObject({ name: "Deleted user", phone: null });
    expect(row.email).toMatch(/@deleted\.invalid$/);

    // The pro keeps the finished job and the review, now from "Deleted user"; the pending request is cancelled.
    const reviews = await request(app).get(`/api/providers/${pro.service.provider.id}/reviews`);
    expect(reviews.body.data.items[0]).toMatchObject({ customerName: "Deleted user", comment: "Spotless." });
    const pendingNow = await request(app).get(`/api/bookings/${pending.body.data.id}`).set("Cookie", pro.cookie);
    expect(pendingNow.body.data.status).toBe("CANCELLED");

    // A pro deleting their account leaves discovery and their public page.
    const proGone = await request(app).delete("/api/auth/me").set("Cookie", pro.cookie).send({ password: "password123" });
    expect(proGone.status).toBe(200);
    expect((await request(app).get(`/api/providers/${pro.service.provider.id}`)).status).toBe(404);
    expect((await request(app).get("/api/services")).body.data.items).toEqual([]);
  });

  it("takes a host's rooms off Servo", async () => {
    const host = await signUp(app, "CUSTOMER");
    await request(app)
      .put("/api/hosting/profile")
      .set("Cookie", host.cookie)
      .send({ about: "I keep a quiet, tidy flat near the park.", phone: "+1 555 0102" });
    const room = await request(app)
      .post("/api/hosting/listings")
      .set("Cookie", host.cookie)
      .send({
        title: "Bright room by the park",
        description: "A sunny double room with a desk, five minutes from the station.",
        area: "Riverside",
        address: "14 Linden Court, Flat 2",
        roomType: "PRIVATE_ROOM",
        stayType: "NIGHTLY",
        price: 45,
        availableFrom: inDays(0).slice(0, 10),
        minStay: 2,
      });
    expect(room.status).toBe(201);

    expect((await request(app).delete("/api/auth/me").set("Cookie", host.cookie).send({ password: "password123" })).status).toBe(200);
    expect((await request(app).get(`/api/rooms/${room.body.data.id}`)).status).toBe(404);
  });

  it("isn't available to admins", async () => {
    const admin = await signUp(app, "CUSTOMER");
    await prisma.user.update({ where: { email: admin.email }, data: { role: "ADMIN" } });
    // The role comes from the account, so the existing session is an admin session now.
    const res = await request(app).delete("/api/auth/me").set("Cookie", admin.cookie).send({ password: "password123" });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/Admin accounts/);
  });
});
