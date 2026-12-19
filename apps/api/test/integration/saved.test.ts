import { beforeEach, describe, expect, it } from "vitest";
import { buildApp, prisma, request, resetDatabase, signUp } from "./helpers.js";

const app = buildApp();

beforeEach(resetDatabase);

/** A pro, a host with one room, and a customer who saves them. */
async function fixture() {
  const pro = await signUp(app, "PROVIDER", "Pia Pro");
  const host = await signUp(app, "CUSTOMER", "Hana Host");
  const customer = await signUp(app, "CUSTOMER", "Cleo Customer");
  const providerId = (await prisma.provider.findFirstOrThrow({ where: { user: { email: pro.email } } })).id;
  await request(app)
    .put("/api/hosting/profile")
    .set("Cookie", host.cookie)
    .send({ about: "I work from home and keep a quiet, tidy flat.", phone: "+1 555 0100" })
    .expect(200);
  const room = await request(app)
    .post("/api/hosting/listings")
    .set("Cookie", host.cookie)
    .send({
      title: "Bright room by the park",
      description: "A sunny double room with a desk, five minutes from the station.",
      area: "Riverside",
      address: "14 Linden Court, Flat 2",
      roomType: "PRIVATE_ROOM",
      stayType: "MONTHLY",
      price: 650,
      availableFrom: new Date().toISOString().slice(0, 10),
      minStay: 1,
    });
  expect(room.status, JSON.stringify(room.body)).toBe(201);
  return { pro, host, customer, providerId, roomId: room.body.data.id as string };
}

const as = (cookie: string) => ({
  ids: () => request(app).get("/api/saved/ids").set("Cookie", cookie),
  list: () => request(app).get("/api/saved").set("Cookie", cookie),
  save: (kind: string, id: string) => request(app).put(`/api/saved/${kind}/${id}`).set("Cookie", cookie),
  unsave: (kind: string, id: string) => request(app).delete(`/api/saved/${kind}/${id}`).set("Cookie", cookie),
});

describe("saved pros and rooms", () => {
  it("needs signing in", async () => {
    expect((await request(app).get("/api/saved")).status).toBe(401);
    expect((await request(app).put("/api/saved/rooms/abc")).status).toBe(401);
  });

  it("saves and unsaves pros and rooms, both safe to repeat, newest first", async () => {
    const { customer, providerId, roomId } = await fixture();
    const me = as(customer.cookie);
    expect((await me.ids()).body.data).toEqual({ providers: [], rooms: [] });

    expect((await me.save("rooms", roomId)).body.data).toEqual({ providers: [], rooms: [roomId] });
    expect((await me.save("rooms", roomId)).status).toBe(200);
    const both = await me.save("providers", providerId);
    expect(both.body.data).toEqual({ providers: [providerId], rooms: [roomId] });

    const page = (await me.list()).body.data;
    expect(page.providers).toHaveLength(1);
    expect(page.providers[0]).toMatchObject({ id: providerId, name: "Pia Pro" });
    expect(page.rooms).toHaveLength(1);
    expect(page.rooms[0]).toMatchObject({ id: roomId, title: "Bright room by the park" });
    expect(page.rooms[0]).not.toHaveProperty("address");

    expect((await me.unsave("rooms", roomId)).body.data).toEqual({ providers: [providerId], rooms: [] });
    expect((await me.unsave("rooms", roomId)).status).toBe(200);
    expect((await me.list()).body.data.rooms).toEqual([]);
  });

  it("keeps each person's saves to themselves", async () => {
    const { customer, host, roomId } = await fixture();
    await as(customer.cookie).save("rooms", roomId).expect(200);
    expect((await as(host.cookie).ids()).body.data.rooms).toEqual([]);
  });

  it("refuses rooms nobody can see, and leaves a saved room off the page while it's hidden", async () => {
    const { customer, host, roomId } = await fixture();
    const me = as(customer.cookie);
    expect((await me.save("rooms", "no-such-room")).status).toBe(404);
    expect((await me.save("providers", "no-such-pro")).status).toBe(404);
    await me.save("rooms", roomId).expect(200);

    const hide = (isActive: boolean) =>
      request(app).patch(`/api/hosting/listings/${roomId}`).set("Cookie", host.cookie).send({ isActive }).expect(200);
    await hide(false);
    expect((await me.list()).body.data.rooms).toEqual([]);
    expect((await me.ids()).body.data.rooms).toEqual([roomId]); // still saved
    const other = await signUp(app, "CUSTOMER");
    expect((await as(other.cookie).save("rooms", roomId)).status).toBe(404);
    await hide(true);
    expect((await me.list()).body.data.rooms).toHaveLength(1);
  });

  it("stops at 200 of each", async () => {
    const { customer, roomId } = await fixture();
    const room = await prisma.roomListing.findUniqueOrThrow({ where: { id: roomId } });
    const { id: _id, createdAt: _c, updatedAt: _u, ...fields } = room;
    await prisma.roomListing.createMany({ data: Array.from({ length: 200 }, () => fields) });
    const others = await prisma.roomListing.findMany({ where: { id: { not: roomId } }, select: { id: true } });
    const userId = (await prisma.user.findUniqueOrThrow({ where: { email: customer.email } })).id;
    await prisma.savedRoom.createMany({ data: others.map(({ id }) => ({ userId, listingId: id })) });

    const full = await as(customer.cookie).save("rooms", roomId);
    expect(full.status).toBe(409);
    expect(full.body.message).toContain("up to 200 rooms");
    expect((await as(customer.cookie).list()).body.data.rooms).toHaveLength(200);
  });

  it("forgets saves when an account is deleted, on either side", async () => {
    const { customer, host, pro, providerId, roomId } = await fixture();
    const me = as(customer.cookie);
    await me.save("rooms", roomId).expect(200);
    await me.save("providers", providerId).expect(200);

    await request(app).delete("/api/auth/me").set("Cookie", host.cookie).send({ password: "password123" }).expect(200);
    await request(app).delete("/api/auth/me").set("Cookie", pro.cookie).send({ password: "password123" }).expect(200);
    expect((await me.ids()).body.data).toEqual({ providers: [], rooms: [] });

    const other = await fixture();
    await as(other.customer.cookie).save("rooms", other.roomId).expect(200);
    await request(app).delete("/api/auth/me").set("Cookie", other.customer.cookie).send({ password: "password123" }).expect(200);
    expect(await prisma.savedRoom.count()).toBe(0);
  });
});
