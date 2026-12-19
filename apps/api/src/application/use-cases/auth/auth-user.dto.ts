import type { User } from "../../../domain/entities/user.entity.js";
import type { UserRole } from "../../../domain/enums/user-role.enum.js";

/** Public view of a user: never includes the password hash. */
export interface AuthUserDto {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  /** Pros and hosts need it before they can publish services or list rooms. */
  emailVerified: boolean;
  createdAt: string;
}

export function toAuthUserDto(user: User): AuthUserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone ?? null,
    role: user.role,
    emailVerified: user.isEmailVerified,
    createdAt: user.createdAt.toISOString(),
  };
}

export interface AuthResult {
  user: AuthUserDto;
  token: string;
}
