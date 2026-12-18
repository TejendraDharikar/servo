import { beforeEach, describe, expect, it } from "vitest";
import { buildApp, createCategory, prisma, request, resetDatabase, signUp, signUpAdmin } from "./helpers.js";

const app = buildApp();

beforeEach(resetDatabase);

type Admin = Awaited<ReturnType<typeof signUpAdmin>>;

const add = (admin: Admin, body: object) => request(app).post("/api/admin/categories").set("Cookie", admin.cookie).send(body);
const change = (admin: Admin, id: string, body: object) =>
  request(app).patch(`/api/admin/categories/${id}`).set("Cookie", admin.cookie).send(body);
const publicNames = async () =>
  ((await request(app).get("/api/categories")).body.data as { name: string }[]).map((c) => c.name);

/** A provider with one service in `categoryId`. */
async function providerWithService(categoryId: string, isActive = true) {
  const provider = await signUp(app, "PROVIDER", "Pat Provider");
  const created = await request(app)
    .post("/api/services")
    .set("Cookie", provider.cookie)
    .send({ name: "Window washing", categoryId, price: 49.5, description: "Up to 3 floors" });
  expect(created.status).toBe(201);
  if (!isActive) {
    const paused = await request(app)
      .patch(`/api/services/${created.body.data.id}`)
      .set("Cookie", provider.cookie)
      .send({ isActive: false });
    expect(paused.status).toBe(200);
  }
  return { provider, serviceId: created.body.data.id as string };
}

describe("admin categories", () => {
  it("are for admins only", async () => {
    const customer = await signUp(app, "CUSTOMER");
    expect((await request(app).get("/api/admin/categories")).status).toBe(401);
    expect((await request(app).get("/api/admin/categories").set("Cookie", customer.cookie)).status).toBe(403);
    expect((await request(app).post("/api/admin/categories").set("Cookie", customer.cookie).send({ name: "Gardening" })).status).toBe(403);
  });

  it("adds a category at the end, refusing a duplicate name or link name", async () => {
    await createCategory("cleaning");
    const admin = await signUpAdmin(app);

    const created = await add(admin, { name: "  Pest Control & Fumigation ", iconName: "Bug", description: "Ants to termites" });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    expect(created.body.data).toMatchObject({
      name: "Pest Control & Fumigation",
      slug: "pest-control-and-fumigation",
      iconName: "Bug",
      isHidden: false,
      servicesCount: 0,
    });
    expect(await publicNames()).toEqual(["Cleaning", "Pest Control & Fumigation"]);

    const responses = await Promise.all([
      add(admin, { name: "Cleaning" }),
      add(admin, { name: "Cleaners", slug: "cleaning" }),
      add(admin, { name: "Gardening", iconName: "NotAnIcon" }),
      add(admin, { name: "Gardening", slug: "Not a slug" }),
      add(admin, { name: "G" }),
    ]);
    expect(responses.map((r) => r.status)).toEqual([409, 409, 400, 400, 400]);
    expect(responses[0].body.message).toContain('already a category called "Cleaning"');
    expect(responses[1].body.message).toContain('link name "cleaning"');
    expect(await prisma.category.count()).toBe(2);
  });

  it("renames without changing the link name, and records only real changes", async () => {
    const category = await createCategory("cleaning");
    const admin = await signUpAdmin(app);

    const renamed = await change(admin, category.id, { name: "Home Cleaning", iconName: "Sparkles" });
    expect(renamed.status).toBe(200);
    expect(renamed.body.data).toMatchObject({ name: "Home Cleaning", slug: "cleaning", iconName: "Sparkles" });
    expect(await publicNames()).toEqual(["Home Cleaning"]);

    expect((await change(admin, category.id, { name: "Home Cleaning" })).status).toBe(200);
    expect(await prisma.adminAction.count()).toBe(1);

    expect((await change(admin, category.id, { colour: "red" })).status).toBe(400);
    expect((await change(admin, "nope", { name: "X-ray" })).status).toBe(404);
  });

  it("hides a category: no new services join, the ones in it keep working", async () => {
    const category = await createCategory("cleaning");
    const other = await createCategory("plumbing");
    const admin = await signUpAdmin(app);
    const { provider, serviceId } = await providerWithService(category.id);

    const hidden = await change(admin, category.id, { isHidden: true });
    expect(hidden.status).toBe(200);
    expect(hidden.body).toMatchObject({ message: "Category hidden.", data: { isHidden: true, activeServicesCount: 1 } });
    expect(await publicNames()).toEqual(["Plumbing"]);

    // The existing service is still bookable and can be edited without moving it.
    const listed = await request(app).get(`/api/services/${serviceId}`);
    expect(listed.body.data.category).toMatchObject({ name: "Cleaning" });
    const edited = await request(app)
      .patch(`/api/services/${serviceId}`)
      .set("Cookie", provider.cookie)
      .send({ categoryId: category.id, price: 55 });
    expect(edited.status, JSON.stringify(edited.body)).toBe(200);

    // But nothing new goes in.
    const newService = await request(app)
      .post("/api/services")
      .set("Cookie", provider.cookie)
      .send({ name: "Gutter cleaning", categoryId: category.id, price: 30, description: "Front and back" });
    expect(newService.status).toBe(400);
    const moved = await request(app).patch(`/api/services/${serviceId}`).set("Cookie", provider.cookie).send({ categoryId: other.id });
    expect(moved.status).toBe(200);
    const movedBack = await request(app).patch(`/api/services/${serviceId}`).set("Cookie", provider.cookie).send({ categoryId: category.id });
    expect(movedBack.status).toBe(400);

    const shown = await change(admin, category.id, { isHidden: false });
    expect(shown.body.message).toBe("Category shown again.");
    expect(await publicNames()).toEqual(["Cleaning", "Plumbing"]);
  });

  it("deletes only a category no service uses, paused ones included", async () => {
    const used = await createCategory("cleaning");
    const empty = await createCategory("plumbing");
    const admin = await signUpAdmin(app);
    await providerWithService(used.id, false);

    const refused = await request(app).delete(`/api/admin/categories/${used.id}`).set("Cookie", admin.cookie);
    expect(refused.status).toBe(409);
    expect(refused.body.message).toContain("Hide it instead");

    const deleted = await request(app).delete(`/api/admin/categories/${empty.id}`).set("Cookie", admin.cookie);
    expect(deleted.status).toBe(200);
    expect(await prisma.category.findUnique({ where: { id: empty.id } })).toBeNull();
    expect((await request(app).delete(`/api/admin/categories/${empty.id}`).set("Cookie", admin.cookie)).status).toBe(404);
  });

  it("reorders the public list, and refuses an order that's out of date", async () => {
    const admin = await signUpAdmin(app);
    const ids: string[] = [];
    for (const name of ["Cleaning", "Plumbing", "Moving"]) {
      const res = await add(admin, { name });
      ids.push(res.body.data.id);
    }
    expect(await publicNames()).toEqual(["Cleaning", "Plumbing", "Moving"]);

    const reordered = await request(app)
      .put("/api/admin/categories/order")
      .set("Cookie", admin.cookie)
      .send({ ids: [ids[2], ids[0], ids[1]] });
    expect(reordered.status).toBe(200);
    expect(reordered.body.data.categories.map((c: { name: string }) => c.name)).toEqual(["Moving", "Cleaning", "Plumbing"]);
    expect(await publicNames()).toEqual(["Moving", "Cleaning", "Plumbing"]);

    for (const stale of [[ids[0], ids[1]], [ids[0], ids[0], ids[1]], [...ids, "someone-else"]]) {
      const res = await request(app).put("/api/admin/categories/order").set("Cookie", admin.cookie).send({ ids: stale });
      expect(res.status).toBe(409);
    }
    expect(await publicNames()).toEqual(["Moving", "Cleaning", "Plumbing"]);
  });

  it("keeps every change in the audit trail, readable after a delete", async () => {
    const admin = await signUpAdmin(app, "Ada Admin");
    const created = await add(admin, { name: "Gardening", iconName: "Leaf" });
    const id = created.body.data.id;
    await change(admin, id, { name: "Garden Care", isHidden: true });
    await change(admin, id, { isHidden: false });
    await request(app).put("/api/admin/categories/order").set("Cookie", admin.cookie).send({ ids: [id] });
    await request(app).delete(`/api/admin/categories/${id}`).set("Cookie", admin.cookie);

    const { body } = await request(app).get("/api/admin/categories").set("Cookie", admin.cookie);
    expect(body.data.categories).toEqual([]);
    const trail = body.data.history.map((h: { type: string; note: string }) => [h.type, h.note]);
    expect(trail.slice(0, 3)).toEqual([
      ["DELETE_CATEGORY", '"Garden Care"'],
      ["REORDER_CATEGORIES", "Garden Care"],
      ["SHOW_CATEGORY", '"Garden Care"'],
    ]);
    // Renamed and hidden in one request: same moment, either order.
    expect(trail.slice(3, 5)).toEqual(
      expect.arrayContaining([
        ["HIDE_CATEGORY", '"Garden Care"'],
        ["UPDATE_CATEGORY", '"Gardening": Name: "Gardening" → "Garden Care"'],
      ]),
    );
    expect(trail[5]).toEqual(["CREATE_CATEGORY", '"Gardening"']);
    expect(body.data.history[0].adminName).toBe("Ada Admin");
  });
});
