import type { UseCase } from "../../common/use-case.interface.js";
import type { UserRepository } from "../../ports/user-repository.port.js";
import type { PasswordHasher } from "../../ports/password-hasher.port.js";
import type { TokenService } from "../../ports/token-service.port.js";
import { UnauthorizedError } from "../../../domain/errors/unauthorized.error.js";
import { toAuthUserDto, type AuthResult } from "./auth-user.dto.js";

export interface LoginUserInput {
  email: string;
  password: string;
}

export interface LoginUserUseCase extends UseCase<LoginUserInput, AuthResult> {}

export class LoginUser implements LoginUserUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  async execute(input: LoginUserInput): Promise<AuthResult> {
    const user = await this.users.findByEmail(input.email.trim().toLowerCase());

    // Same message for unknown email and wrong password, to avoid leaking which accounts exist.
    const passwordMatches =
      user && !user.isDeleted ? await this.passwordHasher.compare(input.password, user.passwordHash) : false;

    if (!user || user.isDeleted || !passwordMatches) {
      throw new UnauthorizedError("Invalid email or password.");
    }

    return {
      user: toAuthUserDto(user),
      token: this.tokens.sign({ sub: user.id, role: user.role, ver: user.sessionVersion }),
    };
  }
}
