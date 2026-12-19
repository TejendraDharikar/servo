import { describe, expect, it, vi } from "vitest";
import { accountEmails } from "../../src/application/notifications/email-templates.js";
import { noNotifications, type Notifications } from "../../src/application/notifications/notifier.js";
import type { EmailVerificationRepository } from "../../src/application/ports/email-verification-repository.port.js";
import {
  CONFIRM_LINK_HOURS,
  EmailConfirmations,
  requireConfirmedEmail,
} from "../../src/application/use-cases/auth/email-verification.use-cases.js";
import { hashLinkToken } from "../../src/application/use-cases/auth/link-tokens.js";
import { RegisterUser } from "../../src/application/use-cases/auth/register-user.use-case.js";
import { User } from "../../src/domain/entities/user.entity.js";
import { UserRole } from "../../src/domain/enums/user-role.enum.js";
import { FakeUserRepository, fakeHasher, fakeTokens } from "../support/fakes.js";

const NOW = new Date("2026-12-19T10:00:00Z");

function setup() {
  const created: Parameters<EmailVerificationRepository["create"]>[0][] = [];
  const links: EmailVerificationRepository = {
    create: vi.fn(async (link) => void created.push(link)),
    countSince: vi.fn(async () => created.length),
    findByTokenHash: vi.fn(async () => null),
    complete: vi.fn(async () => true),
  };
  const emailConfirmation = vi.fn<Notifications["emailConfirmation"]>();
  const confirmations = new EmailConfirmations(links, { ...noNotifications, emailConfirmation }, () => NOW);
  return { created, emailConfirmation, confirmations };
}

describe("email confirmation", () => {
  it("sign-up emails a link and stores only its hash", async () => {
    const { created, emailConfirmation, confirmations } = setup();
    const users = new FakeUserRepository();
    const { user } = await new RegisterUser(users, fakeHasher, fakeTokens, confirmations).execute({
      name: "Pat",
      email: "pat@example.com",
      password: "password123",
      role: "PROVIDER",
    });
    expect(user.emailVerified).toBe(false);
    expect(emailConfirmation).toHaveBeenCalledWith({ userId: user.id, token: expect.any(String), hours: CONFIRM_LINK_HOURS });
    const { token } = emailConfirmation.mock.lastCall![0];
    expect(created[0].tokenHash).toBe(hashLinkToken(token));
    expect(created[0].expiresAt).toEqual(new Date(NOW.getTime() + CONFIRM_LINK_HOURS * 3_600_000));
  });

  it("sends nothing to a confirmed account, and at most 3 links an hour", async () => {
    const { confirmations, emailConfirmation } = setup();
    const user = (verified: boolean) =>
      new User({
        id: "u1",
        name: "Pat",
        email: "pat@example.com",
        passwordHash: "x",
        role: UserRole.PROVIDER,
        emailVerifiedAt: verified ? NOW : null,
        createdAt: NOW,
        updatedAt: NOW,
      });
    expect(await confirmations.send(user(true))).toBe("already-confirmed");
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await confirmations.send(user(false)));
    expect(results).toEqual(["sent", "sent", "sent", "too-many"]);
    expect(emailConfirmation).toHaveBeenCalledTimes(3);
  });

  it("tells unconfirmed pros what to do", async () => {
    const users = new FakeUserRepository();
    const { user } = await new RegisterUser(users, fakeHasher, fakeTokens).execute({
      name: "Pat",
      email: "pat@example.com",
      password: "password123",
    });
    await expect(requireConfirmedEmail(users, user.id, "publish services")).rejects.toThrow(
      "Confirm your email before you publish services. We sent a link to pat@example.com",
    );
  });

  it("the email links to the confirm page and says how long it works", () => {
    const email = accountEmails.confirmEmail("a-b_c", 72, "Pat Lee", { appUrl: "https://servo.test", timeZone: "UTC" });
    expect(email.subject).toBe("Confirm your email for Servo");
    expect(email.text).toContain("Hi Pat,");
    expect(email.text).toContain("https://servo.test/confirm-email?token=a-b_c");
    expect(email.text).toContain("works for 3 days");
    expect(email.text).toContain("If you didn't sign up");
  });
});
