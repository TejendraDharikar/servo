import type { BookingDto } from "@servo/contracts";
import type {
  BookingQueryService,
  BookingRepository,
  BookingView,
  PasswordHasher,
  ProviderRepository,
  ReviewRepository,
  TokenService,
  UserRepository,
} from "../../src/application/ports/index.js";
import { Booking } from "../../src/domain/entities/booking.entity.js";
import { Provider } from "../../src/domain/entities/provider.entity.js";
import type { Review } from "../../src/domain/entities/review.entity.js";
import type { User } from "../../src/domain/entities/user.entity.js";
import { BookingStatus } from "../../src/domain/enums/booking-status.enum.js";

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
  async findById(id: string) {
    const booking = this.bookings.get(id);
    // Hand out a copy, like a real repository would.
    return booking ? new Booking(booking.toJSON()) : null;
  }
  async create(booking: Booking) {
    this.bookings.set(booking.id, booking);
    return booking;
  }
  async saveStatusChange(booking: Booking) {
    if (this.failNextSave) {
      this.failNextSave = false;
      return false;
    }
    this.bookings.set(booking.id, booking);
    return true;
  }
}

export class FakeReviewRepository implements ReviewRepository {
  readonly reviews: Review[] = [];
  async create(review: Review) {
    if (this.reviews.some((r) => r.bookingId === review.bookingId)) return false;
    this.reviews.push(review);
    return true;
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
      service: { id: booking.serviceId, name: "Test service", imageUrl: null, category: { id: "c", name: "C", slug: "c" } },
      provider: { id: booking.providerId, name: "Test provider", avatarUrl: null, location: null },
      customer: { id: booking.customerId, name: "Test customer", phone: null },
      review: review
        ? { id: review.id, rating: review.rating, comment: review.comment ?? null, createdAt: review.createdAt.toISOString() }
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
    createdAt: now,
    updatedAt: now,
    ...overrides,
  });
}

export type { BookingDto };
