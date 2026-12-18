import type { BookingDto } from "@servo/contracts";
import type {
  AvailabilityRepository,
  BookingQueryService,
  BookingRepository,
  BookingSaveResult,
  ScheduleQuery,
  StoredSchedule,
  BookingView,
  PasswordHasher,
  ProviderRepository,
  ReviewRepository,
  TokenService,
  UserRepository,
} from "../../src/application/ports/index.js";
import { Booking } from "../../src/domain/entities/booking.entity.js";
import { Provider } from "../../src/domain/entities/provider.entity.js";
import { Review } from "../../src/domain/entities/review.entity.js";
import type { User } from "../../src/domain/entities/user.entity.js";
import { BookingStatus } from "../../src/domain/enums/booking-status.enum.js";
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

export class FakeBookingRepository implements BookingRepository {
  readonly bookings = new Map<string, Booking>();
  /** Set to simulate someone else changing the booking first. */
  failNextSave = false;
  /** Set to simulate the provider already holding a job at that time. */
  refuseNextAccept = false;
  async findById(id: string) {
    const booking = this.bookings.get(id);
    // Hand out a copy, like a real repository would.
    return booking ? new Booking(booking.toJSON()) : null;
  }
  async create(booking: Booking) {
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
    return "saved";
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
  busy: BusyPeriod[] = [];
  /** Every query made, to check which window was asked for. */
  readonly queries: ScheduleQuery[] = [];

  async getSchedule(_providerId: string, query: ScheduleQuery): Promise<StoredSchedule> {
    this.queries.push(query);
    const { from, to } = query.busyBetween;
    return {
      hours: this.hours,
      timeOff: this.timeOff.filter((t) => t.endDate >= query.timeOffFrom),
      busy: this.busy.filter((b) => b.start < to && b.end > from),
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
