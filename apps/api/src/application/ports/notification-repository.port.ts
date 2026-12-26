import type { NotificationKind, NotificationListDto } from "@servo/contracts";

export interface NewNotification {
  userId: string;
  kind: NotificationKind;
  title: string;
  body: string | null;
  link: string;
  /** The booking or stay it's about, if any. */
  bookingId?: string;
  rentalId?: string;
}

/** What shows in each person's bell. */
export interface NotificationRepository {
  add(notification: NewNotification): Promise<void>;
  /** Newest first, with how many they haven't read. */
  list(userId: string, page: number, limit: number): Promise<NotificationListDto>;
  unreadCount(userId: string): Promise<number>;
  /** Marks these of theirs (others' ids are ignored), or all of them, read; returns how many were unread. */
  markRead(userId: string, which: string[] | "all", at: Date): Promise<number>;
  /** Deletes everyone's notifications from before `before`; returns how many. */
  deleteOlderThan(before: Date): Promise<number>;
}
