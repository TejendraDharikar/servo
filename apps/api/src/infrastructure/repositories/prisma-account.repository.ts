import { prisma } from "@servo/database";
import type { AccountRepository } from "../../application/ports/account-repository.port.js";
import type { SessionState, SessionStore } from "../../application/ports/session-store.port.js";
import { RentalStatus } from "../../domain/enums/rental.enum.js";
import type { UserRole } from "../../domain/enums/user-role.enum.js";

const OPEN_BOOKINGS = ["ACCEPTED", "IN_PROGRESS"] as const;
const OPEN_STAYS = [RentalStatus.ACCEPTED, RentalStatus.ACTIVE];

/** Can never match a bcrypt hash, so nobody can sign in to a deleted account. */
const NO_PASSWORD = "!deleted";

export class PrismaAccountRepository implements AccountRepository, SessionStore {
  async find(userId: string): Promise<SessionState | null> {
    const record = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, sessionVersion: true, deletedAt: true },
    });
    return record ? { ...record, role: record.role as UserRole } : null;
  }

  async isHost(userId: string): Promise<boolean> {
    return (await prisma.hostProfile.count({ where: { userId } })) > 0;
  }

  async updateProfile(userId: string, { name, phone }: { name: string; phone: string | null }): Promise<void> {
    await prisma.user.update({ where: { id: userId }, data: { name, phone } });
  }

  async changePassword(userId: string, passwordHash: string): Promise<number> {
    const record = await prisma.user.update({
      where: { id: userId },
      data: { passwordHash, sessionVersion: { increment: 1 } },
      select: { sessionVersion: true },
    });
    return record.sessionVersion;
  }

  async countCommitments(userId: string): Promise<{ bookings: number; stays: number }> {
    const [bookings, stays] = await Promise.all([
      prisma.booking.count({
        where: {
          status: { in: [...OPEN_BOOKINGS] },
          OR: [{ customerId: userId }, { provider: { userId } }],
        },
      }),
      prisma.rentalRequest.count({
        where: { status: { in: OPEN_STAYS }, OR: [{ renterId: userId }, { host: { userId } }] },
      }),
    ]);
    return { bookings, stays };
  }

  async deleteAccount(userId: string): Promise<void> {
    await prisma.$transaction(async (tx) => {
      await tx.booking.updateMany({
        where: { status: "PENDING", OR: [{ customerId: userId }, { provider: { userId } }] },
        data: { status: "CANCELLED" },
      });
      await tx.rentalRequest.updateMany({
        where: { status: RentalStatus.PENDING, OR: [{ renterId: userId }, { host: { userId } }] },
        data: { status: RentalStatus.CANCELLED },
      });
      await tx.service.updateMany({ where: { provider: { userId } }, data: { isActive: false } });
      // Their repeating jobs stop, as a customer and as a pro.
      await tx.bookingSeries.updateMany({
        where: { endedAt: null, OR: [{ customerId: userId }, { provider: { userId } }] },
        data: { endedAt: new Date(), endReason: "ACCOUNT_DELETED" },
      });
      await tx.provider.updateMany({
        where: { userId },
        data: { profession: null, bio: null, location: null, avatarUrl: null, isVerified: false, verifiedAt: null },
      });
      await tx.roomListing.updateMany({ where: { host: { userId } }, data: { isActive: false } });
      // Their saved pros and rooms, and other people's saves of them.
      await tx.savedProvider.deleteMany({ where: { OR: [{ userId }, { provider: { userId } }] } });
      await tx.savedRoom.deleteMany({ where: { OR: [{ userId }, { listing: { host: { userId } } }] } });
      await tx.hostProfile.updateMany({ where: { userId }, data: { about: "", isVerified: false, verifiedAt: null } });
      // Their bell, and other people's notifications about jobs and stays with them (which name them).
      await tx.notification.deleteMany({
        where: {
          OR: [
            { userId },
            { booking: { OR: [{ customerId: userId }, { provider: { userId } }] } },
            { rental: { OR: [{ renterId: userId }, { host: { userId } }] } },
          ],
        },
      });
      await tx.user.update({
        where: { id: userId },
        data: {
          name: "Deleted user",
          email: `deleted-${userId}@deleted.invalid`,
          phone: null,
          passwordHash: NO_PASSWORD,
          deletedAt: new Date(),
          sessionVersion: { increment: 1 },
        },
      });
    });
  }
}
