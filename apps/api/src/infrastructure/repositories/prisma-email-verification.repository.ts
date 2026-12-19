import { prisma } from "@servo/database";
import type {
  EmailVerificationRecord,
  EmailVerificationRepository,
} from "../../application/ports/email-verification-repository.port.js";

export class PrismaEmailVerificationRepository implements EmailVerificationRepository {
  async create(link: { id: string; userId: string; tokenHash: string; expiresAt: Date }): Promise<void> {
    await prisma.emailVerification.create({ data: link });
  }

  async countSince(userId: string, since: Date): Promise<number> {
    return prisma.emailVerification.count({ where: { userId, createdAt: { gte: since } } });
  }

  async findByTokenHash(tokenHash: string): Promise<EmailVerificationRecord | null> {
    return prisma.emailVerification.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true, expiresAt: true, usedAt: true },
    });
  }

  async complete({ linkId, userId, now }: { linkId: string; userId: string; now: Date }): Promise<boolean> {
    return prisma.$transaction(async (tx) => {
      // Claims the link; of two requests racing with it, only one gets count 1.
      const claimed = await tx.emailVerification.updateMany({
        where: { id: linkId, userId, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (claimed.count === 0) return false;
      await tx.emailVerification.updateMany({ where: { userId, usedAt: null }, data: { usedAt: now } });
      await tx.user.updateMany({ where: { id: userId, emailVerifiedAt: null }, data: { emailVerifiedAt: now } });
      return true;
    });
  }
}
