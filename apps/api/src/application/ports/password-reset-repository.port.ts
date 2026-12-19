/** A "forgot password" link, as stored: only a hash of its token. */
export interface PasswordResetRecord {
  id: string;
  userId: string;
  expiresAt: Date;
  usedAt: Date | null;
}

export interface PasswordResetRepository {
  create(reset: { id: string; userId: string; tokenHash: string; expiresAt: Date }): Promise<void>;
  /** Links made for the account since `since`, used or not: caps how many we email. */
  countSince(userId: string, since: Date): Promise<number>;
  findByTokenHash(tokenHash: string): Promise<PasswordResetRecord | null>;
  /**
   * In one transaction: marks the link used (only if it still works at `now`), stops the
   * account's other links working, saves the new hash and raises the session version so
   * every device is signed out. Returns the new session version, or null when the link had
   * already been used or had run out.
   */
  complete(input: { resetId: string; userId: string; passwordHash: string; now: Date }): Promise<number | null>;
}
