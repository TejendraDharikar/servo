import { prisma } from "@servo/database";
import type {
  PasswordResetRecord,
  PasswordResetRepository,
} from "../../application/ports/password-reset-repository.port.js";

export class PrismaPasswordResetRepository implements PasswordResetRepository {
  async create(reset: { id: string; userId: string; tokenHash: string; expiresAt: Date }): Promise<void> {
    await prisma.passwordReset.create({ data: reset });
  }

  async countSince(userId: string, since: Date): Promise<number> {
    return prisma.passwordReset.count({ where: { userId, createdAt: { gte: since } } });
  }

  async findByTokenHash(tokenHash: string): Promise<PasswordResetRecord | null> {
    return prisma.passwordReset.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true, expiresAt: true, usedAt: true },
    });
  }

  async complete({
    resetId,
    userId,
    passwordHash,
    now,
  }: {
    resetId: string;
    userId: string;
    passwordHash: string;
    now: Date;
  }): Promise<number | null> {
    return prisma.$transaction(async (tx) => {
      // Claims the link; of two requests racing with it, only one gets count 1.
      const claimed = await tx.passwordReset.updateMany({
        where: { id: resetId, userId, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (claimed.count === 0) return null;
      await tx.passwordReset.updateMany({ where: { userId, usedAt: null }, data: { usedAt: now } });
      const user = await tx.user.update({
        where: { id: userId },
        data: { passwordHash, sessionVersion: { increment: 1 } },
        select: { sessionVersion: true },
      });
      return user.sessionVersion;
    });
  }
}
