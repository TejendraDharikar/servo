import type { UserRole } from "../../domain/enums/user-role.enum.js";

export interface AuthTokenPayload {
  sub: string;
  role: UserRole;
  /** The account's session version when the token was issued (tokens from before it existed: 0). */
  ver: number;
}

export interface TokenService {
  sign(payload: AuthTokenPayload): string;
  /** Returns the payload, or null when the token is invalid or expired. */
  verify(token: string): AuthTokenPayload | null;
}
