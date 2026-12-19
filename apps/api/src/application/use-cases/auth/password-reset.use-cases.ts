import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { Notifications } from "../../notifications/notifier.js";
import type { PasswordHasher } from "../../ports/password-hasher.port.js";
import type { PasswordResetRepository } from "../../ports/password-reset-repository.port.js";
import type { TokenService } from "../../ports/token-service.port.js";
import type { UserRepository } from "../../ports/user-repository.port.js";
import { ValidationError } from "../../../domain/errors/validation.error.js";
import { toAuthUserDto, type AuthResult } from "./auth-user.dto.js";

/** How long an emailed link works. */
export const RESET_LINK_MINUTES = 60;
/** Links emailed to one account per hour, so nobody can fill someone's inbox. */
export const RESET_LINKS_PER_HOUR = 3;

const MINUTE = 60_000;

/** What we store for a token: never the token itself. */
export const hashResetToken = (token: string) => createHash("sha256").update(token).digest("hex");

/**
 * Emails a link to reset the password. Says nothing about whether the account exists: the
 * caller always gets the same answer, and the email goes out in the background.
 */
export class RequestPasswordReset {
  constructor(
    private readonly users: UserRepository,
    private readonly resets: PasswordResetRepository,
    private readonly notifications: Notifications,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute({ email }: { email: string }): Promise<void> {
    const user = await this.users.findByEmail(email.trim().toLowerCase());
    if (!user || user.isDeleted) return;
    const now = this.now();
    if ((await this.resets.countSince(user.id, new Date(now.getTime() - 60 * MINUTE))) >= RESET_LINKS_PER_HOUR) return;

    // 256 random bits: can't be guessed, and fits in a link.
    const token = randomBytes(32).toString("base64url");
    await this.resets.create({
      id: randomUUID(),
      userId: user.id,
      tokenHash: hashResetToken(token),
      expiresAt: new Date(now.getTime() + RESET_LINK_MINUTES * MINUTE),
    });
    this.notifications.passwordReset({ userId: user.id, token, minutes: RESET_LINK_MINUTES });
  }
}

const LINK_DEAD = "This link has run out or was already used. Ask for a new one.";

/** Sets a new password from an emailed link, signs out every device and signs in this one. */
export class ResetPassword {
  constructor(
    private readonly users: UserRepository,
    private readonly resets: PasswordResetRepository,
    private readonly hasher: PasswordHasher,
    private readonly tokens: TokenService,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute({ token, password }: { token: string; password: string }): Promise<AuthResult> {
    const now = this.now();
    const reset = await this.resets.findByTokenHash(hashResetToken(token));
    if (!reset || reset.usedAt || reset.expiresAt <= now) throw new ValidationError(LINK_DEAD);
    const user = await this.users.findById(reset.userId);
    if (!user || user.isDeleted) throw new ValidationError(LINK_DEAD);

    const ver = await this.resets.complete({
      resetId: reset.id,
      userId: user.id,
      passwordHash: await this.hasher.hash(password),
      now,
    });
    // Someone used the same link a moment ago.
    if (ver === null) throw new ValidationError(LINK_DEAD);
    return { user: toAuthUserDto(user), token: this.tokens.sign({ sub: user.id, role: user.role, ver }) };
  }
}
