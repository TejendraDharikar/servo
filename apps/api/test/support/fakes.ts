import type { RepeatEndReason } from "@servo/contracts";
import type {
  BookingSeries,
  BookingSeriesRepository,
  NewBookingSeries,
} from "../../src/application/ports/booking-series-repository.port.js";
import type { BookingDto } from "@servo/contracts";
import type {
  AvailabilityRepository,
  BookingQueryService,
  BookingRepository,
  BookingSaveResult,
  BookingSnapshot,
  ReplacedTimeChange,
  ScheduleQuery,
  StoredSchedule,
  BookingView,
  PasswordHasher,
  ProviderRepository,
  ReviewRepository,
  ServiceRepository,
  TokenService,
  UserRepository,
} from "../../src/application/ports/index.js";
import { Booking } from "../../src/domain/entities/booking.entity.js";
import { BookingTimeChange } from "../../src/domain/entities/booking-time-change.entity.js";
import { Provider } from "../../src/domain/entities/provider.entity.js";
import { Review } from "../../src/domain/entities/review.entity.js";
import { Service } from "../../src/domain/entities/service.entity.js";
import type { User } from "../../src/domain/entities/user.entity.js";
import { BookingStatus } from "../../src/domain/enums/booking-status.enum.js";
import { noShowDisputeClosesAt, noShowReportClosesAt, noShowReportOpensAt } from "../../src/domain/bookings/no-show-rules.js";
import type { BusyPeriod, DayHours, TimeOffPeriod } from "../../src/domain/scheduling/availability.js";

/** In-memory stand-ins for the ports, so use cases can be tested without a database. */

export class FakeUserRepository implements UserRepository {
  readonly users = new Map<string, User>();
  async findById(id: string) {
    return this.users.get(id) ?? null;
  }
  async findByEmail(email: string) {
    return [...this.users.values()].find((u) => u.email === email) ?? null;
  }
  async create(user: User) {
    this.users.set(user.id, user);
    return user;
  }
  async update(user: User) {
    this.users.set(user.id, user);
    return user;
  }
  async delete(id: string) {
    this.users.delete(id);
  }
}

/** "hash" = "hashed:" + password, so tests can see what was stored. */
export const fakeHasher: PasswordHasher = {
  hash: async (plain) => `hashed:${plain}`,
  compare: async (plain, hash) => hash === `hashed:${plain}`,
};

export const fakeTokens: TokenService = {
  sign: (payload) => `token:${payload.sub}:${payload.role}`,
  verify: () => null,
};

export class FakeProviderRepository implements ProviderRepository {
  readonly providers: Provider[] = [];
  add(id: string, userId: string) {
    const now = new Date();
    this.providers.push(new Provider({ id, userId, isVerified: false, rating: 0, createdAt: now, updatedAt: now }));
    return this;
  }
  async findById(id: string) {
    return this.providers.find((p) => p.id === id) ?? null;
  }
  async findByUserId(userId: string) {
    return this.providers.find((p) => p.userId === userId) ?? null;
  }
  async update(provider: Provider) {
    return provider;
  }
}

/** Repeating jobs, kept in memory. */
export class FakeBookingSeriesRepository implements BookingSeriesRepository {
  readonly rows = new Map<string, BookingSeries>();
  async findById(id: string) {
    const row = this.rows.get(id);
    return row ? { ...row } : null;
  }
  async end(id: string, reason: RepeatEndReason, at: Date) {
    const row = this.rows.get(id);
    if (!row || row.endedAt) return false;
    this.rows.set(id, { ...row, endedAt: at, endReason: reason });
    return true;
  }
}

export class FakeBookingRepository implements BookingRepository {
  readonly bookings = new Map<string, Booking>();
  /** Repeats saved with their first job. */
  readonly series = new FakeBookingSeriesRepository();
  /** Set to simulate someone else changing the booking first. */
  failNextSave = false;
  /** Set to simulate the provider already holding a job at that time. */
  refuseNextAccept = false;
  async findById(id: string) {
    const booking = this.bookings.get(id);
    // Hand out a copy, like a real repository would.
    return booking ? new Booking(booking.toJSON()) : null;
  }
  async create(booking: Booking, series?: NewBookingSeries) {
    if (series) this.series.rows.set(series.id, { ...series, endedAt: null, endReason: null });
    this.bookings.set(booking.id, booking);
    return booking;
  }
  async saveStatusChange(booking: Booking): Promise<BookingSaveResult> {
    if (this.failNextSave) {
      this.failNextSave = false;
      return "stale";
    }
    if (this.refuseNextAccept && booking.status === BookingStatus.ACCEPTED) {
      this.refuseNextAccept = false;
      return "unavailable";
    }
    this.bookings.set(booking.id, booking);
    for (const change of this.timeChanges.values()) {
      if (change.bookingId === booking.id && change.isOpen) this.close(change.id, "EXPIRED");
    }
    return "saved";
  }

  async saveNoShowDispute(booking: Booking) {
    const stored = this.bookings.get(booking.id);
    if (!stored?.noShow || stored.noShow.disputedAt) return false;
    this.bookings.set(booking.id, new Booking(booking.toJSON()));
    return true;
  }

  /** Every request for a new time and record of a move, by id. */
  readonly timeChanges = new Map<string, BookingTimeChange>();

  private matches(id: string, expected: BookingSnapshot): boolean {
    const stored = this.bookings.get(id);
    return Boolean(stored && stored.status === expected.status && stored.scheduledAt.getTime() === expected.scheduledAt.getTime());
  }

  private close(id: string, status: "WITHDRAWN" | "EXPIRED") {
    const change = this.timeChanges.get(id)!;
    this.timeChanges.set(id, new BookingTimeChange({ ...change.toJSON(), status, decidedAt: new Date() }));
  }

  private insert(change: BookingTimeChange, replaces: ReplacedTimeChange | null): boolean {
    const open = [...this.timeChanges.values()].filter((c) => c.bookingId === change.bookingId && c.isOpen);
    if (open.some((c) => c.id !== replaces?.id)) return false;
    if (replaces) {
      if (!open.some((c) => c.id === replaces.id)) return false;
      this.close(replaces.id, replaces.status);
    }
    this.timeChanges.set(change.id, new BookingTimeChange(change.toJSON()));
    return true;
  }

  async findOpenTimeChange(bookingId: string) {
    const open = [...this.timeChanges.values()].find((c) => c.bookingId === bookingId && c.isOpen);
    return open ? new BookingTimeChange(open.toJSON()) : null;
  }

  async addTimeChange(change: BookingTimeChange, expected: BookingSnapshot, replaces: ReplacedTimeChange | null) {
    if (!this.matches(change.bookingId, expected)) return "stale" as const;
    return this.insert(change, replaces) ? ("saved" as const) : ("stale" as const);
  }

  async moveBooking(
    booking: Booking,
    expected: BookingSnapshot,
    change: BookingTimeChange,
    replaces: ReplacedTimeChange | null,
  ): Promise<BookingSaveResult> {
    if (this.failNextSave) {
      this.failNextSave = false;
      return "stale";
    }
    if (!this.matches(booking.id, expected)) return "stale";
    if (this.refuseNextAccept && booking.status === BookingStatus.ACCEPTED) {
      this.refuseNextAccept = false;
      return "unavailable";
    }
    const existing = this.timeChanges.get(change.id);
    if (existing) {
      if (!existing.isOpen) return "stale";
      this.timeChanges.set(change.id, new BookingTimeChange(change.toJSON()));
    } else if (!this.insert(change, replaces)) {
      return "stale";
    }
    this.bookings.set(booking.id, new Booking(booking.toJSON()));
    return "saved";
  }

  async closeTimeChange(change: BookingTimeChange) {
    const existing = this.timeChanges.get(change.id);
    if (!existing?.isOpen) return false;
    this.timeChanges.set(change.id, new BookingTimeChange(change.toJSON()));
    return true;
  }
}

/** Keeps copies, like a database, so a change that isn't saved doesn't show up. */
export class FakeReviewRepository implements ReviewRepository {
  private readonly rows = new Map<string, ReturnType<Review["toJSON"]>>();
  get reviews(): Review[] {
    return [...this.rows.values()].map((row) => new Review({ ...row }));
  }
  async create(review: Review) {
    if (this.rows.has(review.bookingId)) return false;
    this.rows.set(review.bookingId, review.toJSON());
    return true;
  }
  async findByBookingId(bookingId: string) {
    const row = this.rows.get(bookingId);
    return row ? new Review({ ...row }) : null;
  }
  async saveContent(review: Review) {
    const row = this.rows.get(review.bookingId);
    if (!row) return false;
    const { rating, comment, editedAt } = review.toJSON();
    this.rows.set(review.bookingId, { ...row, rating, comment, editedAt });
    return true;
  }
  async saveReply(review: Review) {
    const row = this.rows.get(review.bookingId);
    if (!row) return false;
    const { reply, repliedAt } = review.toJSON();
    this.rows.set(review.bookingId, { ...row, reply, repliedAt });
    return true;
  }
  async delete(review: Review) {
    return this.rows.delete(review.bookingId);
  }
}

/** Builds booking views from the fake repositories' current state. */
export class FakeBookingQueries implements BookingQueryService {
  constructor(
    private readonly bookings: FakeBookingRepository,
    private readonly reviews: FakeReviewRepository = new FakeReviewRepository(),
  ) {}
  async getById(id: string): Promise<BookingView | null> {
    const booking = this.bookings.bookings.get(id);
    if (!booking) return null;
    const review = this.reviews.reviews.find((r) => r.bookingId === id);
    return {
      id: booking.id,
      status: booking.status,
      scheduledAt: booking.scheduledAt.toISOString(),
      address: booking.address,
      details: booking.details ?? null,
      price: booking.price,
      durationMinutes: booking.durationMinutes,
      service: { id: booking.serviceId, name: "Test service", imageUrl: null, category: { id: "c", name: "C", slug: "c" } },
      provider: { id: booking.providerId, name: "Test provider", avatarUrl: null, location: null },
      customer: { id: booking.customerId, name: "Test customer", phone: null },
      review: review
        ? {
            id: review.id,
            rating: review.rating,
            comment: review.comment ?? null,
            createdAt: review.createdAt.toISOString(),
            editedAt: review.editedAt?.toISOString() ?? null,
            reply: review.reply,
            repliedAt: review.repliedAt?.toISOString() ?? null,
          }
        : null,
      timeChange: (() => {
        const open = [...this.bookings.timeChanges.values()].find((c) => c.bookingId === id && c.isOpen);
        return open
          ? {
              id: open.id,
              fromAt: open.fromAt.toISOString(),
              toAt: open.toAt.toISOString(),
              proposedBy: open.proposedBy,
              createdAt: open.createdAt.toISOString(),
            }
          : null;
      })(),
      moves: [...this.bookings.timeChanges.values()]
        .filter((c) => c.bookingId === id && c.status === "ACCEPTED")
        .map((c) => ({
          from: c.fromAt.toISOString(),
          to: c.toAt.toISOString(),
          by: c.proposedBy,
          at: (c.decidedAt ?? c.createdAt).toISOString(),
        })),
      cancelPolicy:
        booking.cancelWindowHours === null
          ? null
          : {
              windowHours: booking.cancelWindowHours,
              freeUntil: new Date(booking.scheduledAt.getTime() - booking.cancelWindowHours * 3_600_000).toISOString(),
            },
      cancellation: booking.cancellation
        ? { ...booking.cancellation, at: booking.cancellation.at.toISOString() }
        : null,
      customerLateCancellations: 0,
      noShowReport:
        booking.status === BookingStatus.ACCEPTED
          ? {
              opensAt: noShowReportOpensAt(booking.scheduledAt).toISOString(),
              closesAt: noShowReportClosesAt(booking.scheduledAt).toISOString(),
            }
          : null,
      noShow: booking.noShow
        ? {
            ...booking.noShow,
            reportedAt: booking.noShow.reportedAt.toISOString(),
            disputedAt: booking.noShow.disputedAt?.toISOString() ?? null,
            disputeClosesAt: noShowDisputeClosesAt(booking.noShow.reportedAt).toISOString(),
          }
        : null,
      customerNoShows: { total: 0, disputed: 0 },
      repeat: (() => {
        const series = booking.seriesId ? this.bookings.series.rows.get(booking.seriesId) : undefined;
        return series
          ? {
              everyWeeks: series.everyWeeks,
              active: !series.endedAt,
              endReason: series.endReason,
              endedAt: series.endedAt?.toISOString() ?? null,
            }
          : null;
      })(),
      createdAt: booking.createdAt.toISOString(),
      updatedAt: booking.updatedAt.toISOString(),
    };
  }
  listForCustomer(): Promise<never> {
    throw new Error("not used in unit tests");
  }
  listForProvider(): Promise<never> {
    throw new Error("not used in unit tests");
  }
}

export function makeBooking(overrides: Partial<ReturnType<Booking["toJSON"]>> = {}): Booking {
  const now = new Date();
  return new Booking({
    id: "booking-1",
    customerId: "customer-user",
    providerId: "provider-1",
    serviceId: "service-1",
    scheduledAt: new Date(now.getTime() + 86_400_000),
    address: "1 Test Street",
    details: null,
    status: BookingStatus.PENDING,
    price: 100,
    durationMinutes: 120,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  });
}

/** A provider's stored schedule, filtered the way the Prisma repository filters it. */
export class FakeAvailabilityRepository implements AvailabilityRepository {
  /** null = never saved, so the default hours apply. */
  hours: DayHours[] | null = null;
  timeOff: TimeOffPeriod[] = [];
  /** Held jobs; `bookingId` lets a check leave out the booking being moved. */
  busy: (BusyPeriod & { bookingId?: string })[] = [];
  /** Every query made, to check which window was asked for. */
  readonly queries: ScheduleQuery[] = [];

  async getSchedule(_providerId: string, query: ScheduleQuery): Promise<StoredSchedule> {
    this.queries.push(query);
    const { from, to } = query.busyBetween;
    return {
      hours: this.hours,
      timeOff: this.timeOff.filter((t) => t.endDate >= query.timeOffFrom),
      busy: this.busy
        .filter((b) => b.start < to && b.end > from && (!query.exceptBookingId || b.bookingId !== query.exceptBookingId))
        .map(({ start, end }) => ({ start, end })),
    };
  }
  async replaceHours(_providerId: string, hours: DayHours[]) {
    this.hours = hours;
  }
  async addTimeOff(_providerId: string, period: TimeOffPeriod) {
    this.timeOff.push(period);
  }
  async removeTimeOff(_providerId: string, id: string) {
    const before = this.timeOff.length;
    this.timeOff = this.timeOff.filter((t) => t.id !== id);
    return this.timeOff.length < before;
  }
}

export type { BookingDto };

/** Services by id; add() one with sensible defaults. */
export class FakeServiceRepository implements ServiceRepository {
  readonly services = new Map<string, Service>();
  add(overrides: Partial<ConstructorParameters<typeof Service>[0]> = {}) {
    const service = new Service({
      id: "service-1",
      providerId: "provider-1",
      categoryId: "c",
      name: "Window washing",
      price: 50,
      durationMinutes: 90,
      isActive: true,
      hours: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...overrides,
    });
    this.services.set(service.id, service);
    return this;
  }
  async findById(id: string) {
    return this.services.get(id) ?? null;
  }
  async create(service: Service) {
    return service;
  }
  async update(service: Service) {
    return service;
  }
  async delete() {}
  async hasBookings() {
    return false;
  }
}
