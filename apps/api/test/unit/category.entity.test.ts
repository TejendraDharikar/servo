import { describe, expect, it } from "vitest";
import { Category, CATEGORY_NAME_MAX_LENGTH, slugify } from "../../src/domain/entities/category.entity.js";
import { ValidationError } from "../../src/domain/errors/validation.error.js";

const make = (fields: { name?: string; slug?: string; description?: string | null; iconName?: string | null } = {}) =>
  Category.create("c1", { name: "Cleaning", ...fields }, 3);

describe("slugify", () => {
  it.each([
    ["Pest Control & Fumigation", "pest-control-and-fumigation"],
    ["  Café   Repairs!! ", "cafe-repairs"],
    ["TV / Appliance", "tv-appliance"],
  ])("%s -> %s", (name, slug) => {
    expect(slugify(name)).toBe(slug);
  });

  it("stays within 40 characters without a trailing hyphen", () => {
    const slug = slugify("Very long category name that keeps going and going");
    expect(slug.length).toBeLessThanOrEqual(40);
    expect(slug.endsWith("-")).toBe(false);
  });
});

describe("Category.create", () => {
  it("tidies the name, makes a link name from it, and starts visible", () => {
    const category = make({ name: "  Home   Cleaning ", description: "  ", iconName: "Sparkles" });
    expect(category.toJSON()).toEqual({
      id: "c1",
      name: "Home Cleaning",
      slug: "home-cleaning",
      description: null,
      iconName: "Sparkles",
      sortOrder: 3,
      isHidden: false,
    });
  });

  it("keeps a link name it's given", () => {
    expect(make({ slug: "cleaners" }).slug).toBe("cleaners");
  });

  it.each([
    [{ name: "x" }],
    [{ name: "x".repeat(CATEGORY_NAME_MAX_LENGTH + 1) }],
    [{ slug: "Not A Slug" }],
    [{ slug: "double--hyphen" }],
    [{ name: "!!!" }],
    [{ description: "x".repeat(161) }],
  ])("refuses %o", (fields) => {
    expect(() => make(fields)).toThrow(ValidationError);
  });
});

describe("Category.update", () => {
  it("describes what changed, for the audit trail", () => {
    const category = make({ iconName: "Sparkles" });
    expect(category.update({ name: "Home cleaning", iconName: "House", description: "Top to bottom" })).toEqual([
      'Name: "Cleaning" → "Home cleaning"',
      "Description changed",
      'Icon: "Sparkles" → "House"',
    ]);
    // The link name doesn't follow a rename, so existing links keep working.
    expect(category.slug).toBe("cleaning");
  });

  it("reports nothing when nothing changed", () => {
    expect(make().update({ name: " Cleaning ", description: "" })).toEqual([]);
  });

  it("leaves the category as it was when the change is invalid", () => {
    const category = make();
    expect(() => category.update({ name: "Fine", slug: "NOT OK" })).toThrow(ValidationError);
    expect(category.name).toBe("Cleaning");
  });

  it("hides and shows, saying whether that changed anything", () => {
    const category = make();
    expect(category.setHidden(true)).toBe(true);
    expect(category.setHidden(true)).toBe(false);
    expect(category.isHidden).toBe(true);
  });
});
