import { prisma } from "@servo/database";
import type { NotificationDto, NotificationListDto } from "@servo/contracts";
import type { NewNotification, NotificationRepository } from "../../application/ports/notification-repository.port.js";
import { paginate } from "./prisma-rental-query.service.js";

type Row = {
  id: string;
  kind: NotificationDto["kind"];
  title: string;
  body: string | null;
  link: string;
  readAt: Date | null;
  createdAt: Date;
};

const toDto = (row: Row): NotificationDto => ({
  id: row.id,
  kind: row.kind,
  title: row.title,
  body: row.body,
  link: row.link,
  readAt: row.readAt?.toISOString() ?? null,
  createdAt: row.createdAt.toISOString(),
});

const SELECT = { id: true, kind: true, title: true, body: true, link: true, readAt: true, createdAt: true } as const;

export class PrismaNotificationRepository implements NotificationRepository {
  async add(notification: NewNotification): Promise<void> {
    await prisma.notification.create({ data: notification });
  }

  async list(userId: string, page: number, limit: number): Promise<NotificationListDto> {
    const [rows, total, unread] = await Promise.all([
      prisma.notification.findMany({
        where: { userId },
        select: SELECT,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.notification.count({ where: { userId } }),
      this.unreadCount(userId),
    ]);
    return { ...paginate(rows.map(toDto), total, page, limit), unread };
  }

  unreadCount(userId: string): Promise<number> {
    return prisma.notification.count({ where: { userId, readAt: null } });
  }

  async markRead(userId: string, which: string[] | "all", at: Date): Promise<number> {
    const { count } = await prisma.notification.updateMany({
      where: { userId, readAt: null, ...(which === "all" ? {} : { id: { in: which } }) },
      data: { readAt: at },
    });
    return count;
  }

  async deleteOlderThan(before: Date): Promise<number> {
    const { count } = await prisma.notification.deleteMany({ where: { createdAt: { lt: before } } });
    return count;
  }
}
