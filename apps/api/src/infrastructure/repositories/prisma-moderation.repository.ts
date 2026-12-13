import { prisma, type Prisma } from "@servo/database";
import type { ModeratedHost, ModeratedProvider, ModeratedRoom, ModerationRepository } from "../../application/ports/admin.port.js";
import { RentalStatus } from "../../domain/enums/rental.enum.js";

type Tx = Prisma.TransactionClient;

/** Marks open reports as handled by this admin. */
function closeOpenReports(tx: Tx, where: Prisma.ListingReportWhereInput, adminId: string, status: "RESOLVED" | "DISMISSED") {
  return tx.listingReport.updateMany({
    where: { ...where, status: "OPEN" },
    data: { status, reviewedById: adminId, reviewedAt: new Date() },
  });
}

/**
 * Pending requests can't go ahead on a room that's been taken down. Accepted and current
 * stays are left alone: the people in them may already have paid or moved in, so an admin
 * contacts them instead of the system cancelling under them.
 */
function cancelPendingRequests(tx: Tx, where: Prisma.RentalRequestWhereInput) {
  return tx.rentalRequest.updateMany({
    where: { ...where, status: RentalStatus.PENDING },
    data: { status: RentalStatus.CANCELLED },
  });
}

export class PrismaModerationRepository implements ModerationRepository {
  async findRoom(listingId: string): Promise<ModeratedRoom | null> {
    const record = await prisma.roomListing.findUnique({
      where: { id: listingId },
      select: {
        id: true,
        hostId: true,
        suspendedAt: true,
        host: { select: { userId: true } },
        _count: { select: { reports: { where: { status: "OPEN" } } } },
      },
    });
    if (!record) return null;
    return {
      id: record.id,
      hostId: record.hostId,
      hostUserId: record.host.userId,
      suspendedAt: record.suspendedAt,
      openReports: record._count.reports,
    };
  }

  findHost(hostId: string): Promise<ModeratedHost | null> {
    return prisma.hostProfile.findUnique({
      where: { id: hostId },
      select: { id: true, userId: true, isVerified: true, suspendedAt: true },
    });
  }

  suspendRoom({ listingId, adminId, reason }: { listingId: string; adminId: string; reason: string }) {
    return prisma.$transaction(async (tx) => {
      const { count } = await tx.roomListing.updateMany({
        where: { id: listingId, suspendedAt: null },
        data: { suspendedAt: new Date(), suspensionReason: reason },
      });
      if (count === 0) return false;
      await closeOpenReports(tx, { listingId }, adminId, "RESOLVED");
      await cancelPendingRequests(tx, { listingId });
      await tx.adminAction.create({ data: { adminId, type: "SUSPEND_ROOM", listingId, note: reason } });
      return true;
    });
  }

  restoreRoom({ listingId, adminId, note }: { listingId: string; adminId: string; note: string | null }) {
    return prisma.$transaction(async (tx) => {
      const { count } = await tx.roomListing.updateMany({
        where: { id: listingId, suspendedAt: { not: null } },
        data: { suspendedAt: null, suspensionReason: null },
      });
      if (count === 0) return false;
      await tx.adminAction.create({ data: { adminId, type: "RESTORE_ROOM", listingId, note } });
      return true;
    });
  }

  dismissReports({ listingId, adminId, note }: { listingId: string; adminId: string; note: string | null }) {
    return prisma.$transaction(async (tx) => {
      const { count } = await closeOpenReports(tx, { listingId }, adminId, "DISMISSED");
      if (count === 0) return false;
      await tx.adminAction.create({ data: { adminId, type: "DISMISS_REPORTS", listingId, note } });
      return true;
    });
  }

  setHostVerified({
    hostId,
    adminId,
    verified,
    note,
  }: {
    hostId: string;
    adminId: string;
    verified: boolean;
    note: string | null;
  }) {
    return prisma.$transaction(async (tx) => {
      const { count } = await tx.hostProfile.updateMany({
        where: { id: hostId, isVerified: !verified },
        data: { isVerified: verified, verifiedAt: verified ? new Date() : null },
      });
      if (count === 0) return false;
      await tx.adminAction.create({
        data: { adminId, type: verified ? "VERIFY_HOST" : "UNVERIFY_HOST", hostId, note },
      });
      return true;
    });
  }

  async findProvider(providerId: string): Promise<ModeratedProvider | null> {
    return prisma.provider.findUnique({
      where: { id: providerId },
      select: { id: true, userId: true, isVerified: true },
    });
  }

  setProviderVerified({
    providerId,
    adminId,
    verified,
    note,
  }: {
    providerId: string;
    adminId: string;
    verified: boolean;
    note: string | null;
  }) {
    return prisma.$transaction(async (tx) => {
      const { count } = await tx.provider.updateMany({
        where: { id: providerId, isVerified: !verified },
        data: { isVerified: verified, verifiedAt: verified ? new Date() : null },
      });
      if (count === 0) return false;
      await tx.adminAction.create({
        data: { adminId, type: verified ? "VERIFY_PROVIDER" : "UNVERIFY_PROVIDER", providerId, note },
      });
      return true;
    });
  }

  suspendHost({ hostId, adminId, reason }: { hostId: string; adminId: string; reason: string }) {
    return prisma.$transaction(async (tx) => {
      const { count } = await tx.hostProfile.updateMany({
        where: { id: hostId, suspendedAt: null },
        data: { suspendedAt: new Date(), suspensionReason: reason },
      });
      if (count === 0) return false;
      await closeOpenReports(tx, { listing: { hostId } }, adminId, "RESOLVED");
      await cancelPendingRequests(tx, { hostId });
      await tx.adminAction.create({ data: { adminId, type: "SUSPEND_HOST", hostId, note: reason } });
      return true;
    });
  }

  restoreHost({ hostId, adminId, note }: { hostId: string; adminId: string; note: string | null }) {
    return prisma.$transaction(async (tx) => {
      const { count } = await tx.hostProfile.updateMany({
        where: { id: hostId, suspendedAt: { not: null } },
        data: { suspendedAt: null, suspensionReason: null },
      });
      if (count === 0) return false;
      // Rooms the admin took down one by one stay down; only the host-wide suspension lifts.
      await tx.adminAction.create({ data: { adminId, type: "RESTORE_HOST", hostId, note } });
      return true;
    });
  }
}
