import { describe, expect, it, vi } from "vitest";
import type { AccountRepository } from "../../src/application/ports/account-repository.port.js";
import type { PasswordHasher } from "../../src/application/ports/password-hasher.port.js";
import type { TokenService } from "../../src/application/ports/token-service.port.js";
import type { UserRepository } from "../../src/application/ports/user-repository.port.js";
import { ChangePassword, DeleteAccount, UpdateAccount } from "../../src/application/use-cases/account/account.use-cases.js";
import { User } from "../../src/domain/entities/user.entity.js";
import { UserRole } from "../../src/domain/enums/user-role.enum.js";

function user(overrides: Partial<ConstructorParameters<typeof User>[0]> = {}) {
  return new User({
    id: "u1",
    name: "Cam",
    email: "cam@example.com",
    passwordHash: "hash:secret",
    role: UserRole.CUSTOMER,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });
}

function fakes(current = user(), overrides: Partial<AccountRepository> = {}) {
  const users = { findById: vi.fn(async () => current) } as unknown as UserRepository;
  const accounts: AccountRepository = {
    isHost: vi.fn(async () => false),
    updateProfile: vi.fn(async () => {}),
    changePassword: vi.fn(async () => 3),
    countCommitments: vi.fn(async () => ({ bookings: 0, stays: 0 })),
    deleteAccount: vi.fn(async () => {}),
    ...overrides,
  };
  const hasher: PasswordHasher = {
    hash: vi.fn(async (plain: string) => `hash:${plain}`),
    compare: vi.fn(async (plain: string, hash: string) => hash === `hash:${plain}`),
  };
  const tokens: TokenService = { sign: vi.fn(() => "token"), verify: vi.fn() };
  return { users, accounts, hasher, tokens };
}

describe("UpdateAccount", () => {
  it("won't let a host clear their phone", async () => {
    const { users, accounts } = fakes(user(), { isHost: vi.fn(async () => true) });
    await expect(new UpdateAccount(users, accounts).execute({ userId: "u1", name: "Cam", phone: null })).rejects.toThrow(
      "Hosts need a phone number",
    );
    expect(accounts.updateProfile).not.toHaveBeenCalled();
  });
});

describe("ChangePassword", () => {
  it("signs the new token with the raised session version", async () => {
    const { users, accounts, hasher, tokens } = fakes();
    await new ChangePassword(users, accounts, hasher, tokens).execute({
      userId: "u1",
      currentPassword: "secret",
      newPassword: "another-secret",
    });
    expect(accounts.changePassword).toHaveBeenCalledWith("u1", "hash:another-secret");
    expect(tokens.sign).toHaveBeenCalledWith({ sub: "u1", role: UserRole.CUSTOMER, ver: 3 });
  });

  it("refuses a wrong current password and reusing the same one", async () => {
    const { users, accounts, hasher, tokens } = fakes();
    const useCase = new ChangePassword(users, accounts, hasher, tokens);
    await expect(useCase.execute({ userId: "u1", currentPassword: "nope", newPassword: "x-12345678" })).rejects.toThrow(
      "isn't right",
    );
    await expect(useCase.execute({ userId: "u1", currentPassword: "secret", newPassword: "secret" })).rejects.toThrow(
      "aren't using now",
    );
    expect(accounts.changePassword).not.toHaveBeenCalled();
  });
});

describe("DeleteAccount", () => {
  it("names what's still open", async () => {
    const { users, accounts, hasher } = fakes(user(), {
      countCommitments: vi.fn(async () => ({ bookings: 2, stays: 1 })),
    });
    await expect(new DeleteAccount(users, accounts, hasher).execute({ userId: "u1", password: "secret" })).rejects.toThrow(
      "You have 2 bookings and 1 stay that someone is relying on. Finish or cancel them first.",
    );
    expect(accounts.deleteAccount).not.toHaveBeenCalled();
  });

  it("refuses admins and deletes everyone else", async () => {
    const admin = fakes(user({ role: UserRole.ADMIN }));
    await expect(
      new DeleteAccount(admin.users, admin.accounts, admin.hasher).execute({ userId: "u1", password: "secret" }),
    ).rejects.toThrow("Admin accounts");

    const { users, accounts, hasher } = fakes();
    await new DeleteAccount(users, accounts, hasher).execute({ userId: "u1", password: "secret" });
    expect(accounts.deleteAccount).toHaveBeenCalledWith("u1");
  });

  it("treats an already deleted account as signed out", async () => {
    const { users, accounts, hasher } = fakes(user({ deletedAt: new Date() }));
    await expect(new DeleteAccount(users, accounts, hasher).execute({ userId: "u1", password: "secret" })).rejects.toThrow(
      "session has ended",
    );
  });
});
