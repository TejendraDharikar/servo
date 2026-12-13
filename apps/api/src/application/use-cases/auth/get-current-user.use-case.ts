import type { UseCase } from "../../common/use-case.interface.js";
import type { UserRepository } from "../../ports/user-repository.port.js";
import { UnauthorizedError } from "../../../domain/errors/unauthorized.error.js";
import { toAuthUserDto, type AuthUserDto } from "./auth-user.dto.js";

export interface GetCurrentUserInput {
  userId: string;
}

export interface GetCurrentUserUseCase extends UseCase<GetCurrentUserInput, AuthUserDto> {}

export class GetCurrentUser implements GetCurrentUserUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute({ userId }: GetCurrentUserInput): Promise<AuthUserDto> {
    const user = await this.users.findById(userId);
    if (!user || user.isDeleted) {
      throw new UnauthorizedError("Your session is no longer valid. Please sign in again.");
    }
    return toAuthUserDto(user);
  }
}
