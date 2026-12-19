import { beforeEach, describe, expect, it } from "vitest";
import { buildApp, createCategory, prisma, request, resetDatabase, signUp } from "./helpers.js";

const app = buildApp();

beforeEach(resetDatabase);

const day = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

async function proWithService(name: string, categoryId: string) {
  const pro = await signUp(app, "PROVIDER", name);
  const service = await request(app)
    .post("/api/services")
    .set("Cookie", pro.cookie)
    .send({ name: `${name}'s service`, categoryId, price: 40 });
  expect(service.status).toBe(201);
  return { ...pro, providerId: service.body.data.provider.id as string, serviceId: service.body.data.id as string };
}

async function room(title: string) {
  const host = await signUp(app, "CUSTOMER", `${title} host`);
  await request(app)
    .put("/api/hosting/profile")
    .set("Cookie", host.cookie)
    .send({ about: "I work from home and keep a quiet, tidy flat.", phone: "+1 555 0100" })
    .expect(200);
  const res = await request(app).post("/api/hosting/listings").set("Cookie", host.cookie).send({
    title,
    description: "A sunny double room with a desk, five minutes from the station.",
    area: "Riverside",
    address: "14 Linden Court, Flat 2",
    roomType: "PRIVATE_ROOM",
    stayType: "MONTHLY",
    price: 450,
    availableFrom: day(0),
    minStay: 1,
    furnished: true,
  });
  expect(res.status).toBe(201);
  return res.body.data.id as string;
}

describe("GET /api/sitemap", () => {
  it("lists the pros and rooms the public can see, and nothing else", async () => {
    const category = await createCategory();
    const listed = await proWithService("Pat Listed", category.id);
    const paused = await proWithService("Pam Paused", category.id);
    await prisma.service.update({ where: { id: paused.serviceId }, data: { isActive: false } });
    await signUp(app, "PROVIDER", "Nia No-Services");
    const shown = await room("Shown room");
    const hidden = await room("Hidden room");
    await prisma.roomListing.update({ where: { id: hidden }, data: { isActive: false } });

    const res = await request(app).get("/api/sitemap");
    expect(res.status).toBe(200);
    expect(res.body.data.providers.map((p: { id: string }) => p.id)).toEqual([listed.providerId]);
    expect(res.body.data.rooms.map((r: { id: string }) => r.id)).toEqual([shown]);
    expect(Number.isNaN(Date.parse(res.body.data.providers[0].updatedAt))).toBe(false);
  });
});
