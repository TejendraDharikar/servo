import type { AccountRepository } from "../../ports/account-repository.port.js";
import type { PasswordHasher } from "../../ports/password-hasher.port.js";
import type { TokenService } from "../../ports/token-service.port.js";
import type { UserRepository } from "../../ports/user-repository.port.js";
import type { User } from "../../../domain/entities/user.entity.js";
import { UserRole } from "../../../domain/enums/user-role.enum.js";
import { ConflictError } from "../../../domain/errors/conflict.error.js";
import { UnauthorizedError } from "../../../domain/errors/unauthorized.error.js";
import { ValidationError } from "../../../domain/errors/validation.error.js";
import { toAuthUserDto, type AuthResult, type AuthUserDto } from "../auth/auth-user.dto.js";

async function activeUser(users: UserRepository, userId: string): Promise<User> {
  const user = await users.findById(userId);
  if (!user || user.isDeleted) throw new UnauthorizedError("Your session has ended. Please sign in again.");
  return user;
}

/** Wrong current password: a 400 on the form, not a sign-out. */
async function checkPassword(hasher: PasswordHasher, password: string, user: User) {
  if (!(await hasher.compare(password, user.passwordHash))) {
    throw new ValidationError("That password isn't right.");
  }
}

export class UpdateAccount {
  constructor(
    private readonly users: UserRepository,
    private readonly accounts: AccountRepository,
  ) {}

  async execute({ userId, name, phone }: { userId: string; name: string; phone: string | null }): Promise<AuthUserDto> {
    await activeUser(this.users, userId);
    if (!phone && (await this.accounts.isHost(userId))) {
      throw new ValidationError("Hosts need a phone number renters can reach once a stay is accepted.");
    }
    await this.accounts.updateProfile(userId, { name, phone });
    return toAuthUserDto(await activeUser(this.users, userId));
  }
}

/** Changing the password signs out every other device; this one gets a fresh token. */
export class ChangePassword {
  constructor(
    private readonly users: UserRepository,
    private readonly accounts: AccountRepository,
    private readonly hasher: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  async execute({
    userId,
    currentPassword,
    newPassword,
  }: {
    userId: string;
    currentPassword: string;
    newPassword: string;
  }): Promise<AuthResult> {
    const user = await activeUser(this.users, userId);
    await checkPassword(this.hasher, currentPassword, user);
    if (currentPassword === newPassword) throw new ValidationError("Choose a password you aren't using now.");
    const ver = await this.accounts.changePassword(userId, await this.hasher.hash(newPassword));
    return { user: toAuthUserDto(user), token: this.tokens.sign({ sub: user.id, role: user.role, ver }) };
  }
}

export class DeleteAccount {
  constructor(
    private readonly users: UserRepository,
    private readonly accounts: AccountRepository,
    private readonly hasher: PasswordHasher,
  ) {}

  async execute({ userId, password }: { userId: string; password: string }): Promise<void> {
    const user = await activeUser(this.users, userId);
    await checkPassword(this.hasher, password, user);
    if (user.role === UserRole.ADMIN) {
      throw new ConflictError("Admin accounts can't be deleted here. Ask another admin to remove your access.");
    }
    const { bookings, stays } = await this.accounts.countCommitments(userId);
    if (bookings > 0 || stays > 0) {
      const open = [
        bookings > 0 && `${bookings} ${bookings === 1 ? "booking" : "bookings"}`,
        stays > 0 && `${stays} ${stays === 1 ? "stay" : "stays"}`,
      ]
        .filter(Boolean)
        .join(" and ");
      throw new ConflictError(
        `You have ${open} that someone is relying on. Finish or cancel ${bookings + stays === 1 ? "it" : "them"} first.`,
      );
    }
    await this.accounts.deleteAccount(userId);
  }
}
