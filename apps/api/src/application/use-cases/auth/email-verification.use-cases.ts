import { randomUUID } from "node:crypto";
import type { Notifications } from "../../notifications/notifier.js";
import type { EmailVerificationRepository } from "../../ports/email-verification-repository.port.js";
import type { UserRepository } from "../../ports/user-repository.port.js";
import type { User } from "../../../domain/entities/user.entity.js";
import { ConflictError } from "../../../domain/errors/conflict.error.js";
import { ForbiddenError } from "../../../domain/errors/forbidden.error.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";
import { ValidationError } from "../../../domain/errors/validation.error.js";
import { hashLinkToken, newLinkToken } from "./link-tokens.js";

/** How long a "confirm your email" link works. */
export const CONFIRM_LINK_HOURS = 72;
/** Links emailed to one account per hour. */
export const CONFIRM_LINKS_PER_HOUR = 3;

const HOUR = 3_600_000;

/** Emails "confirm your email" links. Used at sign-up and when someone asks for a new link. */
export class EmailConfirmations {
  constructor(
    private readonly links: EmailVerificationRepository,
    private readonly notifications: Notifications,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async send(user: User): Promise<"sent" | "already-confirmed" | "too-many"> {
    if (user.isEmailVerified) return "already-confirmed";
    const now = this.now();
    if ((await this.links.countSince(user.id, new Date(now.getTime() - HOUR))) >= CONFIRM_LINKS_PER_HOUR) {
      return "too-many";
    }
    const token = newLinkToken();
    await this.links.create({
      id: randomUUID(),
      userId: user.id,
      tokenHash: hashLinkToken(token),
      expiresAt: new Date(now.getTime() + CONFIRM_LINK_HOURS * HOUR),
    });
    this.notifications.emailConfirmation({ userId: user.id, token, hours: CONFIRM_LINK_HOURS });
    return "sent";
  }
}

/** "Send the link again", for a signed-in account that hasn't confirmed yet. */
export class ResendEmailConfirmation {
  constructor(
    private readonly users: UserRepository,
    private readonly confirmations: EmailConfirmations,
  ) {}

  async execute({ userId }: { userId: string }): Promise<{ email: string }> {
    const user = await this.users.findById(userId);
    if (!user || user.isDeleted) throw new NotFoundError("Account not found.");
    const result = await this.confirmations.send(user);
    if (result === "already-confirmed") throw new ConflictError("Your email is already confirmed.");
    if (result === "too-many") {
      throw new ConflictError(
        `We've sent ${CONFIRM_LINKS_PER_HOUR} links in the last hour. Check your spam folder, or try again later.`,
      );
    }
    return { email: user.email };
  }
}

const LINK_BROKEN = "This link doesn't work. Sign in and send yourself a new one.";
const LINK_DEAD = "This link has run out or was already used. Sign in and send yourself a new one.";

/**
 * Confirms the email from a link. Works without signing in, since people often open it on
 * another device. Opening it again after it worked is fine: it just says it's confirmed.
 */
export class ConfirmEmail {
  constructor(
    private readonly users: UserRepository,
    private readonly links: EmailVerificationRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute({ token }: { token: string }): Promise<{ email: string }> {
    const link = await this.links.findByTokenHash(hashLinkToken(token));
    if (!link) throw new ValidationError(LINK_BROKEN);
    const user = await this.users.findById(link.userId);
    if (!user || user.isDeleted) throw new ValidationError(LINK_BROKEN);
    if (user.isEmailVerified) return { email: user.email };

    const now = this.now();
    if (link.usedAt || link.expiresAt <= now) throw new ValidationError(LINK_DEAD);
    if (!(await this.links.complete({ linkId: link.id, userId: user.id, now }))) {
      // Another click of the same link may have just confirmed it.
      if ((await this.users.findById(user.id))?.isEmailVerified) return { email: user.email };
      throw new ValidationError(LINK_DEAD);
    }
    return { email: user.email };
  }
}

/** Pros and hosts confirm their email before anything of theirs goes public. */
export async function requireConfirmedEmail(users: UserRepository, userId: string, action: string): Promise<void> {
  const user = await users.findById(userId);
  if (user && !user.isEmailVerified) {
    throw new ForbiddenError(
      `Confirm your email before you ${action}. We sent a link to ${user.email}; you can send a new one from the bar at the top of the page.`,
    );
  }
}
