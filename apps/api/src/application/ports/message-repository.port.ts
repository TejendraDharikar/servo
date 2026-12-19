/** One booking's or one stay's messages. */
export type ThreadRef = { kind: "booking"; id: string } | { kind: "stay"; id: string };

export interface MessageRecord {
  id: string;
  body: string;
  senderId: string;
  /** "Deleted user" once the sender deletes their account. */
  senderName: string;
  readAt: Date | null;
  createdAt: Date;
}

export interface MessageRepository {
  /** Oldest first. */
  list(thread: ThreadRef): Promise<MessageRecord[]>;
  create(message: { id: string; thread: ThreadRef; senderId: string; body: string; createdAt: Date }): Promise<MessageRecord>;
  /** Marks what the other person sent as read by `readerId`. */
  markRead(thread: ThreadRef, readerId: string, now: Date): Promise<void>;
  /** Messages from `senderId` the other person hasn't seen yet. */
  countUnreadFrom(thread: ThreadRef, senderId: string): Promise<number>;
  /** Unread messages to `userId`, by booking, and by stay as a renter and as a host. */
  unreadFor(userId: string): Promise<UnreadCounts>;
}

export interface UnreadCounts {
  bookings: Record<string, number>;
  staysAsRenter: Record<string, number>;
  staysAsHost: Record<string, number>;
}
