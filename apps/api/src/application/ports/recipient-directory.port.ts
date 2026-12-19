import type { EmailPreferencesDto } from "@servo/contracts";

export interface Recipient {
  userId: string;
  name: string;
  email: string;
  /** Which optional emails they want. */
  emailPreferences: EmailPreferencesDto;
}

/** Who to email. Deleted accounts come back as null, so they never get mail. */
export interface RecipientDirectory {
  user(userId: string): Promise<Recipient | null>;
  provider(providerId: string): Promise<Recipient | null>;
  host(hostId: string): Promise<Recipient | null>;
}
