import type { UserRole } from "../../domain/enums/user-role.enum.js";

export interface AuthTokenPayload {
  sub: string;
  role: UserRole;
}

export interface TokenService {
  sign(payload: AuthTokenPayload): string;
  /** Returns the payload, or null when the token is invalid or expired. */
  verify(token: string): AuthTokenPayload | null;
}
