import type { EmailPreferencesDto, UnsubscribeLinkDto } from "@servo/contracts";
import type { EmailPreferenceRepository, UnsubscribeLinks } from "../../ports/email-preferences.port.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";

const BAD_LINK = "This unsubscribe link doesn't work. You can choose your emails in your account settings.";

/** "tejendra@example.com" -> "t•••@example.com": enough to recognise, not enough to harvest. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  return at > 0 ? `${email[0]}•••${email.slice(at)}` : "•••";
}

export class GetEmailPreferences {
  constructor(private readonly preferences: EmailPreferenceRepository) {}

  async execute({ userId }: { userId: string }): Promise<EmailPreferencesDto> {
    const found = await this.preferences.get(userId);
    if (!found) throw new NotFoundError("Account not found.");
    return found.preferences;
  }
}

export class UpdateEmailPreferences {
  constructor(private readonly preferences: EmailPreferenceRepository) {}

  async execute({ userId, changes }: { userId: string; changes: Partial<EmailPreferencesDto> }): Promise<EmailPreferencesDto> {
    if (!(await this.preferences.get(userId))) throw new NotFoundError("Account not found.");
    return this.preferences.set(userId, changes);
  }
}

/** What an unsubscribe link is about, for the page it opens. Works without signing in. */
export class ReadUnsubscribeLink {
  constructor(
    private readonly links: UnsubscribeLinks,
    private readonly preferences: EmailPreferenceRepository,
  ) {}

  async execute({ token }: { token: string }): Promise<UnsubscribeLinkDto> {
    const link = this.links.read(token);
    const found = link && (await this.preferences.get(link.userId));
    if (!link || !found) throw new NotFoundError(BAD_LINK);
    return { topic: link.topic, email: maskEmail(found.email), subscribed: found.preferences[link.topic] };
  }
}

/** Turns one kind of email off from its link (or back on, to undo). Works without signing in. */
export class Unsubscribe {
  constructor(
    private readonly links: UnsubscribeLinks,
    private readonly preferences: EmailPreferenceRepository,
  ) {}

  async execute({ token, subscribed = false }: { token: string; subscribed?: boolean }): Promise<UnsubscribeLinkDto> {
    const link = this.links.read(token);
    const found = link && (await this.preferences.get(link.userId));
    if (!link || !found) throw new NotFoundError(BAD_LINK);
    const preferences = await this.preferences.set(link.userId, { [link.topic]: subscribed });
    return { topic: link.topic, email: maskEmail(found.email), subscribed: preferences[link.topic] };
  }
}
