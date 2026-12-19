import type { EmailPreferencesDto, EmailTopic } from "@servo/contracts";

/** Which optional emails each person wants. */
export interface EmailPreferenceRepository {
  /** Null for accounts that don't exist or were deleted. */
  get(userId: string): Promise<{ email: string; preferences: EmailPreferencesDto } | null>;
  set(userId: string, changes: Partial<EmailPreferencesDto>): Promise<EmailPreferencesDto>;
}

/**
 * Signed links that turn one kind of email off (or back on) without signing in. They don't
 * expire: an unsubscribe link should keep working for as long as the emails it came in do.
 */
export interface UnsubscribeLinks {
  token(userId: string, topic: EmailTopic): string;
  /** Null when the token wasn't made by `token` (tampered with, or made with another secret). */
  read(token: string): { userId: string; topic: EmailTopic } | null;
}
