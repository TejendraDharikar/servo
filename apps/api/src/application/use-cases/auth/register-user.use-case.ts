import { randomUUID } from "node:crypto";
import type { UseCase } from "../../common/use-case.interface.js";
import type { UserRepository } from "../../ports/user-repository.port.js";
import type { PasswordHasher } from "../../ports/password-hasher.port.js";
import type { TokenService } from "../../ports/token-service.port.js";
import { User } from "../../../domain/entities/user.entity.js";
import { UserRole } from "../../../domain/enums/user-role.enum.js";
import { ConflictError } from "../../../domain/errors/conflict.error.js";
import type { EmailConfirmations } from "./email-verification.use-cases.js";
import { toAuthUserDto, type AuthResult } from "./auth-user.dto.js";

export interface RegisterUserInput {
  name: string;
  email: string;
  password: string;
  phone?: string;
  role?: typeof UserRole.CUSTOMER | typeof UserRole.PROVIDER;
}

export interface RegisterUserUseCase extends UseCase<RegisterUserInput, AuthResult> {}

export class RegisterUser implements RegisterUserUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: TokenService,
    /** Emails the "confirm your email" link. */
    private readonly confirmations?: EmailConfirmations,
  ) {}

  async execute(input: RegisterUserInput): Promise<AuthResult> {
    const email = input.email.trim().toLowerCase();

    if (await this.users.findByEmail(email)) {
      throw new ConflictError("An account with this email already exists.");
    }

    const now = new Date();
    const user = new User({
      id: randomUUID(),
      name: input.name.trim(),
      email,
      passwordHash: await this.passwordHasher.hash(input.password),
      phone: input.phone?.trim() || null,
      role: input.role ?? UserRole.CUSTOMER,
      createdAt: now,
      updatedAt: now,
    });

    const created = await this.users.create(user);
    await this.confirmations?.send(created);

    return {
      user: toAuthUserDto(created),
      token: this.tokens.sign({ sub: created.id, role: created.role, ver: created.sessionVersion }),
    };
  }
}
