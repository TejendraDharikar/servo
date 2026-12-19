import { prisma } from "@servo/database";
import type { EmailPreferencesDto } from "@servo/contracts";
import type { EmailPreferenceRepository } from "../../application/ports/email-preferences.port.js";

const SELECT = { email: true, deletedAt: true, emailMessages: true, emailReminders: true, emailReviews: true } as const;

const toDto = (row: { emailMessages: boolean; emailReminders: boolean; emailReviews: boolean }): EmailPreferencesDto => ({
  messages: row.emailMessages,
  reminders: row.emailReminders,
  reviews: row.emailReviews,
});

export class PrismaEmailPreferenceRepository implements EmailPreferenceRepository {
  async get(userId: string) {
    const row = await prisma.user.findUnique({ where: { id: userId }, select: SELECT });
    return row && !row.deletedAt ? { email: row.email, preferences: toDto(row) } : null;
  }

  async set(userId: string, changes: Partial<EmailPreferencesDto>): Promise<EmailPreferencesDto> {
    const row = await prisma.user.update({
      where: { id: userId },
      data: { emailMessages: changes.messages, emailReminders: changes.reminders, emailReviews: changes.reviews },
      select: SELECT,
    });
    return toDto(row);
  }
}
