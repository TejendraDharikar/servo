import { describe, expect, it, vi } from "vitest";
import { noNotifications, type Notifications } from "../../src/application/notifications/notifier.js";
import type { PasswordHasher } from "../../src/application/ports/password-hasher.port.js";
import type {
  PasswordResetRecord,
  PasswordResetRepository,
} from "../../src/application/ports/password-reset-repository.port.js";
import type { TokenService } from "../../src/application/ports/token-service.port.js";
import type { UserRepository } from "../../src/application/ports/user-repository.port.js";
import {
  RESET_LINK_MINUTES,
  RESET_LINKS_PER_HOUR,
  RequestPasswordReset,
  ResetPassword,
} from "../../src/application/use-cases/auth/password-reset.use-cases.js";
import { hashLinkToken } from "../../src/application/use-cases/auth/link-tokens.js";
import { User } from "../../src/domain/entities/user.entity.js";
import { UserRole } from "../../src/domain/enums/user-role.enum.js";
import { accountEmails } from "../../src/application/notifications/email-templates.js";

const NOW = new Date("2026-12-19T10:00:00Z");
const MINUTE = 60_000;

function user(overrides: Partial<ConstructorParameters<typeof User>[0]> = {}) {
  return new User({
    id: "u1",
    name: "Cam Lee",
    email: "cam@example.com",
    passwordHash: "hash:old",
    role: UserRole.CUSTOMER,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  });
}

/** Keeps links in memory, the way the database would. */
class FakeResets implements PasswordResetRepository {
  rows: (PasswordResetRecord & { tokenHash: string; createdAt: Date })[] = [];
  passwordHash: string | null = null;
  version = 4;
  constructor(private readonly clock: () => Date) {}

  async create(reset: { id: string; userId: string; tokenHash: string; expiresAt: Date }) {
    this.rows.push({ ...reset, usedAt: null, createdAt: this.clock() });
  }
  async countSince(userId: string, since: Date) {
    return this.rows.filter((r) => r.userId === userId && r.createdAt >= since).length;
  }
  async findByTokenHash(tokenHash: string) {
    const row = this.rows.find((r) => r.tokenHash === tokenHash);
    return row ? { id: row.id, userId: row.userId, expiresAt: row.expiresAt, usedAt: row.usedAt } : null;
  }
  async complete({ resetId, userId, passwordHash, now }: { resetId: string; userId: string; passwordHash: string; now: Date }) {
    const row = this.rows.find((r) => r.id === resetId && r.userId === userId && !r.usedAt && r.expiresAt > now);
    if (!row) return null;
    for (const r of this.rows) if (r.userId === userId && !r.usedAt) r.usedAt = now;
    this.passwordHash = passwordHash;
    return ++this.version;
  }
}

function setup(current: User | null = user()) {
  let now = NOW;
  const clock = () => now;
  const users = {
    findByEmail: vi.fn(async (email: string) => (current && email === current.email ? current : null)),
    findById: vi.fn(async (id: string) => (current && id === current.id ? current : null)),
  } as unknown as UserRepository;
  const resets = new FakeResets(clock);
  const passwordReset = vi.fn<Notifications["passwordReset"]>();
  const notifications: Notifications = { ...noNotifications, passwordReset };
  const hasher: PasswordHasher = { hash: async (plain) => `hash:${plain}`, compare: async () => false };
  const tokens: TokenService = { sign: vi.fn(() => "session-token"), verify: vi.fn() };
  return {
    resets,
    passwordReset,
    tokens,
    request: new RequestPasswordReset(users, resets, notifications, clock),
    reset: new ResetPassword(users, resets, hasher, tokens, clock),
    /** The token from the last email "sent". */
    lastToken: () => passwordReset.mock.lastCall![0].token,
    later: (minutes: number) => (now = new Date(now.getTime() + minutes * MINUTE)),
  };
}

describe("RequestPasswordReset", () => {
  it("emails a link and stores only a hash of its token", async () => {
    const { request, resets, passwordReset, lastToken } = setup();
    await request.execute({ email: "  Cam@Example.com " });
    expect(passwordReset).toHaveBeenCalledWith({ userId: "u1", token: expect.any(String), minutes: RESET_LINK_MINUTES });
    const token = lastToken();
    expect(token.length).toBeGreaterThanOrEqual(43);
    expect(resets.rows).toHaveLength(1);
    expect(resets.rows[0].tokenHash).toBe(hashLinkToken(token));
    expect(resets.rows[0].tokenHash).not.toContain(token);
    expect(resets.rows[0].expiresAt).toEqual(new Date(NOW.getTime() + RESET_LINK_MINUTES * MINUTE));
  });

  it("does nothing, quietly, for unknown and deleted accounts", async () => {
    for (const current of [null, user({ deletedAt: NOW })]) {
      const { request, resets, passwordReset } = setup(current);
      await expect(request.execute({ email: "cam@example.com" })).resolves.toBeUndefined();
      expect(resets.rows).toHaveLength(0);
      expect(passwordReset).not.toHaveBeenCalled();
    }
  });

  it(`sends at most ${RESET_LINKS_PER_HOUR} links an hour`, async () => {
    const { request, passwordReset, later } = setup();
    for (let i = 0; i < RESET_LINKS_PER_HOUR + 2; i++) await request.execute({ email: "cam@example.com" });
    expect(passwordReset).toHaveBeenCalledTimes(RESET_LINKS_PER_HOUR);
    later(61);
    await request.execute({ email: "cam@example.com" });
    expect(passwordReset).toHaveBeenCalledTimes(RESET_LINKS_PER_HOUR + 1);
  });
});

describe("ResetPassword", () => {
  it("sets the password and signs in with the raised session version", async () => {
    const { request, reset, resets, tokens, lastToken } = setup();
    await request.execute({ email: "cam@example.com" });
    const result = await reset.execute({ token: lastToken(), password: "new-password" });
    expect(resets.passwordHash).toBe("hash:new-password");
    expect(tokens.sign).toHaveBeenCalledWith({ sub: "u1", role: UserRole.CUSTOMER, ver: 5 });
    expect(result).toMatchObject({ token: "session-token", user: { id: "u1", email: "cam@example.com" } });
  });

  it("works once, and using one link stops the others", async () => {
    const { request, reset, lastToken } = setup();
    await request.execute({ email: "cam@example.com" });
    const first = lastToken();
    await request.execute({ email: "cam@example.com" });
    const second = lastToken();
    await reset.execute({ token: second, password: "new-password" });
    for (const token of [first, second]) {
      await expect(reset.execute({ token, password: "another-one" })).rejects.toThrow("run out or was already used");
    }
  });

  it("refuses a link that has run out, a made-up one, and one for a deleted account", async () => {
    const { request, reset, lastToken, later } = setup();
    await request.execute({ email: "cam@example.com" });
    const token = lastToken();
    await expect(reset.execute({ token: "made-up", password: "new-password" })).rejects.toThrow("run out");
    later(RESET_LINK_MINUTES);
    await expect(reset.execute({ token, password: "new-password" })).rejects.toThrow("run out");

    const deleted = setup(user({ deletedAt: NOW }));
    await deleted.resets.create({ id: "r1", userId: "u1", tokenHash: hashLinkToken("t"), expiresAt: new Date(NOW.getTime() + MINUTE) });
    await expect(deleted.reset.execute({ token: "t", password: "new-password" })).rejects.toThrow("run out");
  });
});

describe("the reset email", () => {
  it("links to the reset page with the token, and says it's safe to ignore", () => {
    const email = accountEmails.passwordReset("a-b_c", 60, "Cam Lee", { appUrl: "https://servo.test", timeZone: "UTC" });
    expect(email.subject).toBe("Reset your Servo password");
    expect(email.text).toContain("Hi Cam,");
    expect(email.text).toContain("https://servo.test/reset-password?token=a-b_c");
    expect(email.text).toContain("next 60 minutes");
    expect(email.text).toContain("ignore this email");
    expect(email.html).toContain('href="https://servo.test/reset-password?token=a-b_c"');
  });
});
