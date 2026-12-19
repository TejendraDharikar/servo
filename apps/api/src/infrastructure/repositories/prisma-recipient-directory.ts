import { prisma } from "@servo/database";
import type { Recipient, RecipientDirectory } from "../../application/ports/recipient-directory.port.js";

const RECIPIENT = {
  id: true,
  name: true,
  email: true,
  deletedAt: true,
  emailMessages: true,
  emailReminders: true,
  emailReviews: true,
} as const;

type Row = {
  id: string;
  name: string;
  email: string;
  deletedAt: Date | null;
  emailMessages: boolean;
  emailReminders: boolean;
  emailReviews: boolean;
};

const live = (user: Row | null | undefined): Recipient | null =>
  user && !user.deletedAt
    ? {
        userId: user.id,
        name: user.name,
        email: user.email,
        emailPreferences: { messages: user.emailMessages, reminders: user.emailReminders, reviews: user.emailReviews },
      }
    : null;

export class PrismaRecipientDirectory implements RecipientDirectory {
  async user(userId: string): Promise<Recipient | null> {
    return live(await prisma.user.findUnique({ where: { id: userId }, select: RECIPIENT }));
  }

  async provider(providerId: string): Promise<Recipient | null> {
    const provider = await prisma.provider.findUnique({ where: { id: providerId }, select: { user: { select: RECIPIENT } } });
    return live(provider?.user);
  }

  async host(hostId: string): Promise<Recipient | null> {
    const host = await prisma.hostProfile.findUnique({ where: { id: hostId }, select: { user: { select: RECIPIENT } } });
    return live(host?.user);
  }
}
