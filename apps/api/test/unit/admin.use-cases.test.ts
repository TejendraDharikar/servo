import { describe, expect, it, vi } from "vitest";
import type { AdminQueryService, ModerationRepository } from "../../src/application/ports/admin.port.js";
import { ModerateHost, ModerateProvider, ModerateRoom } from "../../src/application/use-cases/admin/admin.use-cases.js";
import { ConflictError } from "../../src/domain/errors/conflict.error.js";
import { NotFoundError } from "../../src/domain/errors/not-found.error.js";

function fakes(overrides: Partial<ModerationRepository> = {}) {
  const moderation: ModerationRepository = {
    findRoom: vi.fn(async () => ({ id: "l1", hostId: "h1", hostUserId: "host-user", suspendedAt: null, openReports: 2 })),
    findHost: vi.fn(async () => ({ id: "h1", userId: "host-user", isVerified: false, suspendedAt: null })),
    findProvider: vi.fn(async () => ({ id: "p1", userId: "pro-user", isVerified: false })),
    suspendRoom: vi.fn(async () => true),
    restoreRoom: vi.fn(async () => true),
    dismissReports: vi.fn(async () => true),
    setHostVerified: vi.fn(async () => true),
    setProviderVerified: vi.fn(async () => true),
    suspendHost: vi.fn(async () => true),
    restoreHost: vi.fn(async () => true),
    ...overrides,
  };
  const queries = {
    getRoom: vi.fn(async () => ({ room: {} })),
    getHost: vi.fn(async () => ({ host: {} })),
    getProvider: vi.fn(async () => ({ provider: {} })),
  } as unknown as AdminQueryService;
  return { moderation, queries };
}

describe("ModerateRoom", () => {
  it("takes a room down with the reason", async () => {
    const { moderation, queries } = fakes();
    await new ModerateRoom(moderation, queries).execute({ adminId: "a1", listingId: "l1", action: "suspend", reason: "Scam" });
    expect(moderation.suspendRoom).toHaveBeenCalledWith({ listingId: "l1", adminId: "a1", reason: "Scam" });
  });

  it("refuses changes that don't fit the room's state", async () => {
    const { moderation, queries } = fakes({
      findRoom: vi.fn(async () => ({ id: "l1", hostId: "h1", hostUserId: "u", suspendedAt: null, openReports: 0 })),
    });
    const useCase = new ModerateRoom(moderation, queries);
    await expect(useCase.execute({ adminId: "a1", listingId: "l1", action: "restore", note: null })).rejects.toThrow(
      ConflictError,
    );
    await expect(
      useCase.execute({ adminId: "a1", listingId: "l1", action: "dismiss-reports", note: null }),
    ).rejects.toThrow("no open reports");
  });

  it("reports a lost race as a conflict", async () => {
    const { moderation, queries } = fakes({ suspendRoom: vi.fn(async () => false) });
    await expect(
      new ModerateRoom(moderation, queries).execute({ adminId: "a1", listingId: "l1", action: "suspend", reason: "x" }),
    ).rejects.toThrow("Someone else just changed this");
  });

  it("won't let an admin moderate their own room", async () => {
    const { moderation, queries } = fakes();
    await expect(
      new ModerateRoom(moderation, queries).execute({ adminId: "host-user", listingId: "l1", action: "suspend", reason: "x" }),
    ).rejects.toThrow("your own room");
    expect(moderation.suspendRoom).not.toHaveBeenCalled();
  });

  it("is not found for a missing room", async () => {
    const { moderation, queries } = fakes({ findRoom: vi.fn(async () => null) });
    await expect(
      new ModerateRoom(moderation, queries).execute({ adminId: "a1", listingId: "x", action: "restore", note: null }),
    ).rejects.toThrow(NotFoundError);
  });
});

describe("ModerateHost", () => {
  it("verifies, but not while hosting is suspended", async () => {
    const { moderation, queries } = fakes();
    await new ModerateHost(moderation, queries).execute({ adminId: "a1", hostId: "h1", action: "verify", note: "ID checked" });
    expect(moderation.setHostVerified).toHaveBeenCalledWith({ hostId: "h1", adminId: "a1", verified: true, note: "ID checked" });

    const suspended = fakes({
      findHost: vi.fn(async () => ({ id: "h1", userId: "u", isVerified: false, suspendedAt: new Date() })),
    });
    await expect(
      new ModerateHost(suspended.moderation, suspended.queries).execute({ adminId: "a1", hostId: "h1", action: "verify", note: null }),
    ).rejects.toThrow("Restore this host");
  });

  it("won't suspend twice or restore an active host", async () => {
    const { moderation, queries } = fakes();
    await expect(
      new ModerateHost(moderation, queries).execute({ adminId: "a1", hostId: "h1", action: "restore", note: null }),
    ).rejects.toThrow(ConflictError);
    const suspended = fakes({
      findHost: vi.fn(async () => ({ id: "h1", userId: "u", isVerified: true, suspendedAt: new Date() })),
    });
    await expect(
      new ModerateHost(suspended.moderation, suspended.queries).execute({ adminId: "a1", hostId: "h1", action: "suspend", reason: "x" }),
    ).rejects.toThrow("already suspended");
  });
});

describe("ModerateProvider", () => {
  it("verifies a pro with the admin's note", async () => {
    const { moderation, queries } = fakes();
    await new ModerateProvider(moderation, queries).execute({ adminId: "a1", providerId: "p1", action: "verify", note: "ID seen" });
    expect(moderation.setProviderVerified).toHaveBeenCalledWith({ providerId: "p1", adminId: "a1", verified: true, note: "ID seen" });
    expect(queries.getProvider).toHaveBeenCalledWith("p1");
  });

  it("refuses to verify twice or unverify someone who isn't verified", async () => {
    const verified = fakes({ findProvider: vi.fn(async () => ({ id: "p1", userId: "u", isVerified: true })) });
    await expect(
      new ModerateProvider(verified.moderation, verified.queries).execute({ adminId: "a1", providerId: "p1", action: "verify", note: null }),
    ).rejects.toThrow("already verified");
    const plain = fakes();
    await expect(
      new ModerateProvider(plain.moderation, plain.queries).execute({ adminId: "a1", providerId: "p1", action: "unverify", note: null }),
    ).rejects.toThrow("isn't verified");
    expect(plain.moderation.setProviderVerified).not.toHaveBeenCalled();
  });

  it("won't let an admin verify themselves", async () => {
    const { moderation, queries } = fakes();
    await expect(
      new ModerateProvider(moderation, queries).execute({ adminId: "pro-user", providerId: "p1", action: "verify", note: null }),
    ).rejects.toThrow("verify yourself");
  });

  it("reports a missing pro and a lost race", async () => {
    const missing = fakes({ findProvider: vi.fn(async () => null) });
    await expect(
      new ModerateProvider(missing.moderation, missing.queries).execute({ adminId: "a1", providerId: "x", action: "verify", note: null }),
    ).rejects.toThrow(NotFoundError);
    const raced = fakes({ setProviderVerified: vi.fn(async () => false) });
    await expect(
      new ModerateProvider(raced.moderation, raced.queries).execute({ adminId: "a1", providerId: "p1", action: "verify", note: null }),
    ).rejects.toThrow("Someone else just changed this");
  });
});
