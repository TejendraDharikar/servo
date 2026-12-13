import type { UserRole } from "../../domain/enums/user-role.enum.js";

/** What the auth check needs to know about an account on every signed-in request. */
export interface SessionState {
  role: UserRole;
  sessionVersion: number;
  deletedAt: Date | null;
}

export interface SessionStore {
  find(userId: string): Promise<SessionState | null>;
}
