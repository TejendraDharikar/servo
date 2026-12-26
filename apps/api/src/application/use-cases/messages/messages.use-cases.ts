import { randomUUID } from "node:crypto";
import { MESSAGE_MAX_LENGTH, type MessageDto, type MessageThreadDto, type UnreadMessagesDto } from "@servo/contracts";
import type { MessageRecipient, Notifications } from "../../notifications/notifier.js";
import type { BookingQueryService } from "../../ports/booking-query.port.js";
import type { MessageRecord, MessageRepository, ThreadRef } from "../../ports/message-repository.port.js";
import type { ProviderRepository } from "../../ports/provider-repository.port.js";
import type { RecipientDirectory } from "../../ports/recipient-directory.port.js";
import type { RentalQueryService } from "../../ports/rental-query.port.js";
import { ConflictError } from "../../../domain/errors/conflict.error.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";
import { ValidationError } from "../../../domain/errors/validation.error.js";
import { threadClosedReason } from "../../../domain/messaging/thread-rules.js";
import { resolveBookingActor } from "../bookings/booking-access.js";
import { resolveRentalActor } from "../rentals/rental-access.js";

/** What a thread needs to know about its booking or stay, for one of its two people. */
interface ThreadContext {
  closedReason: string | null;
  /** The signed-in user's name, as the other person knows them. */
  myName: string;
  other: MessageRecipient;
  /** The service or room. */
  about: string;
  path: string;
}

/** Loads a booking's or stay's thread for one of its two people; anyone else gets a 404. */
export class Threads {
  constructor(
    private readonly bookings: BookingQueryService,
    private readonly providers: ProviderRepository,
    private readonly rentals: RentalQueryService,
    private readonly directory: RecipientDirectory,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async open(userId: string, thread: ThreadRef): Promise<ThreadContext> {
    return thread.kind === "booking" ? this.booking(userId, thread.id) : this.stay(userId, thread.id);
  }

  private async booking(userId: string, id: string): Promise<ThreadContext> {
    const view = await this.bookings.getById(id);
    if (!view) throw new NotFoundError("Booking");
    const actor = await resolveBookingActor(this.providers, userId, {
      customerId: view.customer.id,
      providerId: view.provider.id,
    });
    const isCustomer = actor === "customer";
    const otherAlive = isCustomer
      ? await this.directory.provider(view.provider.id)
      : await this.directory.user(view.customer.id);
    return {
      closedReason: threadClosedReason({
        kind: "booking",
        status: view.status,
        // Bookings don't record when they were completed; nothing changes them after that.
        finishedAt:
          view.status === "COMPLETED"
            ? new Date(view.updatedAt)
            : view.noShow
              ? new Date(view.noShow.reportedAt)
              : null,
        otherDeleted: !otherAlive,
        now: this.now(),
      }),
      myName: isCustomer ? view.customer.name : view.provider.name,
      other: isCustomer ? { providerId: view.provider.id } : { userId: view.customer.id },
      about: view.service.name,
      path: `/bookings/${id}`,
    };
  }

  private async stay(userId: string, id: string): Promise<ThreadContext> {
    const view = await this.rentals.getRental(id);
    if (!view) throw new NotFoundError("Stay");
    const actor = resolveRentalActor(userId, { renterId: view.renter.id, hostUserId: view.host.userId });
    const isRenter = actor === "renter";
    const otherAlive = isRenter ? await this.directory.host(view.host.id) : await this.directory.user(view.renter.id);
    return {
      closedReason: threadClosedReason({
        kind: "stay",
        status: view.status,
        finishedAt: view.endedAt ? new Date(view.endedAt) : null,
        otherDeleted: !otherAlive,
        now: this.now(),
      }),
      myName: isRenter ? view.renter.name : view.host.name,
      other: isRenter ? { hostId: view.host.id } : { userId: view.renter.id },
      about: view.listing.title,
      path: `/stays/${id}`,
    };
  }
}

const toDto = (record: MessageRecord, userId: string): MessageDto => ({
  id: record.id,
  body: record.body,
  mine: record.senderId === userId,
  senderName: record.senderName,
  readAt: record.readAt?.toISOString() ?? null,
  createdAt: record.createdAt.toISOString(),
});

/** Reads a thread; what the other person sent counts as read from now. */
export class GetMessages {
  constructor(
    private readonly threads: Threads,
    private readonly messages: MessageRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute({ userId, thread }: { userId: string; thread: ThreadRef }): Promise<MessageThreadDto> {
    const context = await this.threads.open(userId, thread);
    const records = await this.messages.list(thread);
    if (records.some((r) => r.senderId !== userId && !r.readAt)) await this.messages.markRead(thread, userId, this.now());
    return {
      messages: records.map((r) => toDto(r, userId)),
      canSend: context.closedReason === null,
      closedReason: context.closedReason,
    };
  }
}

export class SendMessage {
  constructor(
    private readonly threads: Threads,
    private readonly messages: MessageRepository,
    private readonly notifications: Notifications,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute({ userId, thread, body }: { userId: string; thread: ThreadRef; body: string }): Promise<MessageDto> {
    const text = body.replace(/\r\n/g, "\n").trim();
    if (!text) throw new ValidationError("Write a message first.");
    if (text.length > MESSAGE_MAX_LENGTH) {
      throw new ValidationError(`Keep messages under ${MESSAGE_MAX_LENGTH} characters.`);
    }
    const context = await this.threads.open(userId, thread);
    if (context.closedReason) throw new ConflictError(context.closedReason);

    const record = await this.messages.create({ id: randomUUID(), thread, senderId: userId, body: text, createdAt: this.now() });
    // One email per burst: only when this is the first message they haven't seen yet.
    if ((await this.messages.countUnreadFrom(thread, userId)) === 1) {
      this.notifications.messageReceived(context.other, { from: context.myName, about: context.about, path: context.path, body: text });
    }
    return toDto(record, userId);
  }
}

export class GetUnreadMessages {
  constructor(private readonly messages: MessageRepository) {}

  async execute({ userId }: { userId: string }): Promise<UnreadMessagesDto> {
    const { bookings, staysAsRenter, staysAsHost } = await this.messages.unreadFor(userId);
    const sum = (counts: Record<string, number>) => Object.values(counts).reduce((total, n) => total + n, 0);
    const byArea = { bookings: sum(bookings), stays: sum(staysAsRenter), hosting: sum(staysAsHost) };
    return {
      total: byArea.bookings + byArea.stays + byArea.hosting,
      bookings,
      stays: { ...staysAsRenter, ...staysAsHost },
      byArea,
    };
  }
}
