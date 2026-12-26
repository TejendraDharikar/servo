import { NOTIFICATION_KEEP_DAYS, type NotificationListDto, type UnreadNotificationsDto } from "@servo/contracts";
import type { NotificationRepository } from "../../ports/notification-repository.port.js";

const DAY_MS = 24 * 60 * 60 * 1000;

/** The bell's list: the signed-in person's notifications, newest first. */
export class ListNotifications {
  constructor(private readonly notifications: NotificationRepository) {}

  execute({ userId, page, limit }: { userId: string; page: number; limit: number }): Promise<NotificationListDto> {
    return this.notifications.list(userId, page, limit);
  }
}

/** The bell's count, which the header checks every so often. */
export class CountUnreadNotifications {
  constructor(private readonly notifications: NotificationRepository) {}

  async execute({ userId }: { userId: string }): Promise<UnreadNotificationsDto> {
    return { unread: await this.notifications.unreadCount(userId) };
  }
}

/** Marks some of their notifications (or all) read, and returns what's still unread. */
export class MarkNotificationsRead {
  constructor(
    private readonly notifications: NotificationRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute({ userId, which }: { userId: string; which: string[] | "all" }): Promise<UnreadNotificationsDto> {
    await this.notifications.markRead(userId, which, this.now());
    return { unread: await this.notifications.unreadCount(userId) };
  }
}

/** Hourly: deletes notifications older than 90 days. */
export class PruneNotifications {
  constructor(
    private readonly notifications: NotificationRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(): Promise<{ deleted: number }> {
    const before = new Date(this.now().getTime() - NOTIFICATION_KEEP_DAYS * DAY_MS);
    return { deleted: await this.notifications.deleteOlderThan(before) };
  }
}
