import { prisma } from "@servo/database";
import type { Recipient, RecipientDirectory } from "../../application/ports/recipient-directory.port.js";

const RECIPIENT = { name: true, email: true, deletedAt: true } as const;

const live = (user: { name: string; email: string; deletedAt: Date | null } | null | undefined): Recipient | null =>
  user && !user.deletedAt ? { name: user.name, email: user.email } : null;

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
