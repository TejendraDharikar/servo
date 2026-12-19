import { prisma, type Prisma } from "@servo/database";
import type {
  MessageRecord,
  MessageRepository,
  ThreadRef,
  UnreadCounts,
} from "../../application/ports/message-repository.port.js";

const inThread = (thread: ThreadRef): Prisma.MessageWhereInput =>
  thread.kind === "booking" ? { bookingId: thread.id } : { rentalId: thread.id };

const withSender = { sender: { select: { name: true } } } as const;
type Row = Prisma.MessageGetPayload<{ include: typeof withSender }>;

const toRecord = (row: Row): MessageRecord => ({
  id: row.id,
  body: row.body,
  senderId: row.senderId,
  senderName: row.sender.name,
  readAt: row.readAt,
  createdAt: row.createdAt,
});

export class PrismaMessageRepository implements MessageRepository {
  async list(thread: ThreadRef): Promise<MessageRecord[]> {
    const rows = await prisma.message.findMany({
      where: inThread(thread),
      include: withSender,
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    return rows.map(toRecord);
  }

  async create({
    id,
    thread,
    senderId,
    body,
    createdAt,
  }: {
    id: string;
    thread: ThreadRef;
    senderId: string;
    body: string;
    createdAt: Date;
  }): Promise<MessageRecord> {
    const row = await prisma.message.create({
      data: {
        id,
        senderId,
        body,
        createdAt,
        ...(thread.kind === "booking" ? { bookingId: thread.id } : { rentalId: thread.id }),
      },
      include: withSender,
    });
    return toRecord(row);
  }

  async markRead(thread: ThreadRef, readerId: string, now: Date): Promise<void> {
    await prisma.message.updateMany({
      where: { ...inThread(thread), senderId: { not: readerId }, readAt: null },
      data: { readAt: now },
    });
  }

  async countUnreadFrom(thread: ThreadRef, senderId: string): Promise<number> {
    return prisma.message.count({ where: { ...inThread(thread), senderId, readAt: null } });
  }

  async unreadFor(userId: string): Promise<UnreadCounts> {
    const unread = (where: Prisma.MessageWhereInput, by: "bookingId" | "rentalId") =>
      prisma.message
        .groupBy({ by: [by], where: { readAt: null, senderId: { not: userId }, ...where }, _count: { _all: true } })
        .then((rows) =>
          Object.fromEntries(
            rows.map((row) => [(row as Record<string, unknown>)[by] as string, row._count._all]),
          ) as Record<string, number>,
        );
    const [bookings, staysAsRenter, staysAsHost] = await Promise.all([
      unread({ booking: { OR: [{ customerId: userId }, { provider: { userId } }] } }, "bookingId"),
      unread({ rental: { renterId: userId } }, "rentalId"),
      unread({ rental: { host: { userId } } }, "rentalId"),
    ]);
    return { bookings, staysAsRenter, staysAsHost };
  }
}
