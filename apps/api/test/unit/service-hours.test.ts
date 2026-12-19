import { describe, expect, it } from "vitest";
import { Service } from "../../src/domain/entities/service.entity.js";
import { intersectHours } from "../../src/domain/scheduling/availability.js";

const at = (weekday: number, from: number, to: number) => ({ weekday, startMinute: from * 60, endMinute: to * 60 });

describe("intersectHours", () => {
  it("keeps only the times both share, day by day", () => {
    const provider = [at(1, 8, 12), at(1, 13, 18), at(2, 9, 17)];
    const service = [at(1, 10, 15), at(3, 9, 17)];
    expect(intersectHours(provider, service)).toEqual([at(1, 10, 12), at(1, 13, 15)]);
    expect(intersectHours(provider, [at(1, 12, 13)])).toEqual([]);
  });
});

describe("a service's own hours", () => {
  const props = {
    id: "s1",
    providerId: "p1",
    categoryId: "c1",
    name: "Window washing",
    price: 40,
    durationMinutes: 120,
    isActive: true,
    hours: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  it("are checked and sorted like working hours", () => {
    const service = new Service({ ...props, hours: [at(3, 9, 12), at(1, 14, 18), at(1, 9, 12)] });
    expect(service.hours).toEqual([at(1, 9, 12), at(1, 14, 18), at(3, 9, 12)]);
    expect(() => new Service({ ...props, hours: [at(1, 9, 12), at(1, 11, 14)] })).toThrow("overlap");
  });

  it("need at least one time long enough for a job", () => {
    expect(() => new Service({ ...props, hours: [] })).toThrow("at least one time");
    expect(() => new Service({ ...props, hours: [at(1, 9, 10)] })).toThrow("long enough");
    const service = new Service(props);
    expect(() => service.update({ hours: [at(1, 9, 10)] })).toThrow("long enough");
    service.update({ hours: [at(1, 9, 11)] });
    service.update({ hours: null });
    expect(service.hours).toBeNull();
  });
});
