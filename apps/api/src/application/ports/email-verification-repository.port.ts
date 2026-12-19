/** A "confirm your email" link, as stored: only a hash of its token. */
export interface EmailVerificationRecord {
  id: string;
  userId: string;
  expiresAt: Date;
  usedAt: Date | null;
}

export interface EmailVerificationRepository {
  create(link: { id: string; userId: string; tokenHash: string; expiresAt: Date }): Promise<void>;
  /** Links made for the account since `since`: caps how many we email. */
  countSince(userId: string, since: Date): Promise<number>;
  findByTokenHash(tokenHash: string): Promise<EmailVerificationRecord | null>;
  /**
   * In one transaction: marks the link used (only if it still works at `now`), stops the
   * account's other links and records the email as confirmed. False when the link had already
   * been used or had run out.
   */
  complete(input: { linkId: string; userId: string; now: Date }): Promise<boolean>;
}
