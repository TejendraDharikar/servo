import request from "supertest";
import type { Express } from "express";
import { prisma } from "@servo/database";
import { createApp, type AppDependencies } from "../../src/app.js";
import { silentLogger } from "../../src/infrastructure/observability/logger.js";
import { CheckDatabaseHealth } from "../../src/application/use-cases/health/check-database-health.use-case.js";
import { PrismaDatabaseHealthChecker } from "../../src/infrastructure/database/prisma-database-health-checker.js";
import { PrismaUserRepository } from "../../src/infrastructure/repositories/prisma-user.repository.js";
import { PrismaProviderRepository } from "../../src/infrastructure/repositories/prisma-provider.repository.js";
import { PrismaServiceRepository } from "../../src/infrastructure/repositories/prisma-service.repository.js";
import { PrismaCategoryRepository } from "../../src/infrastructure/repositories/prisma-category.repository.js";
import { PrismaCatalogQueryService } from "../../src/infrastructure/repositories/prisma-catalog-query.service.js";
import { PrismaBookingRepository } from "../../src/infrastructure/repositories/prisma-booking.repository.js";
import { PrismaBookingQueryService } from "../../src/infrastructure/repositories/prisma-booking-query.service.js";
import { PrismaReviewRepository } from "../../src/infrastructure/repositories/prisma-review.repository.js";
import {
  PrismaHostRepository,
  PrismaListingRepository,
  PrismaRentalRepository,
  PrismaStayReviewRepository,
  PrismaListingReportRepository,
} from "../../src/infrastructure/repositories/prisma-rental.repositories.js";
import { PrismaRentalQueryService } from "../../src/infrastructure/repositories/prisma-rental-query.service.js";
import { PrismaModerationRepository } from "../../src/infrastructure/repositories/prisma-moderation.repository.js";
import { PrismaAdminQueryService } from "../../src/infrastructure/repositories/prisma-admin-query.service.js";
import { PrismaAccountRepository } from "../../src/infrastructure/repositories/prisma-account.repository.js";
import { PrismaPasswordResetRepository } from "../../src/infrastructure/repositories/prisma-password-reset.repository.js";
import { PrismaEmailVerificationRepository } from "../../src/infrastructure/repositories/prisma-email-verification.repository.js";
import { PrismaMessageRepository } from "../../src/infrastructure/repositories/prisma-message.repository.js";
import { PrismaUploadedPhotoRepository } from "../../src/infrastructure/repositories/prisma-uploaded-photo.repository.js";
import { PrismaEmailPreferenceRepository } from "../../src/infrastructure/repositories/prisma-email-preference.repository.js";
import { PrismaSavedRepository } from "../../src/infrastructure/repositories/prisma-saved.repository.js";
import { PrismaNotificationRepository } from "../../src/infrastructure/repositories/prisma-notification.repository.js";
import { PrismaBookingSeriesRepository } from "../../src/infrastructure/repositories/prisma-booking-series.repository.js";
import { InAppNotifications } from "../../src/application/notifications/in-app-notifications.js";
import { HmacUnsubscribeLinks } from "../../src/infrastructure/email/hmac-unsubscribe-links.js";
import { HmacCalendarFeedLinks } from "../../src/infrastructure/email/hmac-calendar-feed-links.js";
import { PrismaCalendarFeedRepository } from "../../src/infrastructure/repositories/prisma-calendar-feed.repository.js";

/** Signs unsubscribe links in tests; the app and the mailing notifier share it. */
export const unsubscribeLinks = new HmacUnsubscribeLinks("test-secret");
/** Signs calendar feed links in tests. */
export const calendarFeedLinks = new HmacCalendarFeedLinks("test-secret");
export const TEST_APP_URL = "https://servo.test";
import { JwtTokenService } from "../../src/infrastructure/security/jwt-token-service.js";
import { BcryptPasswordHasher } from "../../src/infrastructure/security/bcrypt-password-hasher.js";
import { EmailNotifications } from "../../src/application/notifications/notifier.js";
import { MemoryEmailSender } from "../../src/infrastructure/email/memory-email-sender.js";
import { PrismaRecipientDirectory } from "../../src/infrastructure/repositories/prisma-recipient-directory.js";
import { PrismaAvailabilityRepository } from "../../src/infrastructure/repositories/prisma-availability.repository.js";
import { MemoryPhotoStorage } from "../../src/infrastructure/photos/memory-photo-storage.js";
import {
  createRateLimiters,
  noRateLimits,
  type RateLimiters,
} from "../../src/presentation/middleware/rate-limit.middleware.js";

export const COOKIE = "servo_token";

export function buildApp(
  options: { rateLimiters?: RateLimiters; trustProxy?: number; overrides?: Partial<AppDependencies> } = {},
): Express {
  const accounts = new PrismaAccountRepository();
  return createApp({
    checkDatabaseHealth: new CheckDatabaseHealth(new PrismaDatabaseHealthChecker()),
    userRepository: new PrismaUserRepository(),
    // Cost 4 instead of 12: same behaviour, much faster tests.
    passwordHasher: new BcryptPasswordHasher(4),
    tokenService: new JwtTokenService(process.env.JWT_SECRET!, 3600),
    providerRepository: new PrismaProviderRepository(),
    serviceRepository: new PrismaServiceRepository(),
    categoryRepository: new PrismaCategoryRepository(),
    catalogQueries: new PrismaCatalogQueryService(),
    bookingRepository: new PrismaBookingRepository(),
    bookingQueries: new PrismaBookingQueryService(),
    reviewRepository: new PrismaReviewRepository(),
    hostRepository: new PrismaHostRepository(),
    listingRepository: new PrismaListingRepository(),
    rentalRepository: new PrismaRentalRepository(),
    stayReviewRepository: new PrismaStayReviewRepository(),
    listingReportRepository: new PrismaListingReportRepository(),
    rentalQueries: new PrismaRentalQueryService(),
    moderationRepository: new PrismaModerationRepository(),
    adminQueries: new PrismaAdminQueryService(),
    accountRepository: accounts,
    passwordResetRepository: new PrismaPasswordResetRepository(),
    emailVerificationRepository: new PrismaEmailVerificationRepository(),
    messageRepository: new PrismaMessageRepository(),
    recipientDirectory: new PrismaRecipientDirectory(),
    sessionStore: accounts,
    availabilityRepository: new PrismaAvailabilityRepository(),
    // UTC, so the default hours (8:00 to 20:00) are easy to aim at with jobAt().
    scheduling: { timeZone: "UTC" },
    photoStorage: new MemoryPhotoStorage(),
    uploadedPhotoRepository: new PrismaUploadedPhotoRepository(),
    emailPreferenceRepository: new PrismaEmailPreferenceRepository(),
    savedRepository: new PrismaSavedRepository(),
    notificationRepository: new PrismaNotificationRepository(),
    bookingSeriesRepository: new PrismaBookingSeriesRepository(),
    calendarFeedRepository: new PrismaCalendarFeedRepository(),
    calendarFeedLinks,
    appUrl: TEST_APP_URL,
    unsubscribeLinks,
    auth: { cookieName: COOKIE, cookieMaxAgeMs: 3_600_000, secureCookies: false },
    corsOrigin: "http://localhost:3000",
    trustProxy: options.trustProxy ?? 0,
    rateLimiters: options.rateLimiters ?? noRateLimits,
    logger: silentLogger,
    ...options.overrides,
  });
}

export { createRateLimiters };

/** An app that keeps its emails in memory. Await `mail.settled()` before checking `mail.sent`. */
export function buildMailingApp() {
  const sender = new MemoryEmailSender();
  const notifications = new EmailNotifications(
    sender,
    new PrismaRecipientDirectory(),
    { appUrl: "https://servo.test", timeZone: "UTC" },
    (error) => {
      throw error;
    },
    unsubscribeLinks,
  );
  const app = buildApp({ overrides: { notifications } });
  const mail = {
    /** Waits for emails still on their way, then forgets everything sent so far. */
    async reset() {
      await notifications.idle();
      sender.clear();
    },
    async settled() {
      await notifications.idle();
      return sender.sent;
    },
    async to(address: string) {
      await notifications.idle();
      return sender.to(address);
    },
  };
  return { app, mail, notifications };
}

/** An app that puts notifications in the bell (no emails). Await `bell.settled()` before checking. */
export function buildBellApp() {
  const notifications = new InAppNotifications(
    new PrismaRecipientDirectory(),
    new PrismaNotificationRepository(),
    { timeZone: "UTC" },
    (error) => {
      throw error;
    },
  );
  const app = buildApp({ overrides: { notifications } });
  return { app, bell: { settled: () => notifications.idle() }, notifications };
}

/** Empties every table (the guard in global-setup makes sure this is a test database). */
export async function resetDatabase(): Promise<void> {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length === 0) return;
  const list = tables.map((t) => `"public"."${t.tablename}"`).join(", ");
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}

let counter = 0;

/**
 * Registers a user and returns their session cookie ("servo_token=..."). The email counts as
 * confirmed, as if they'd opened the link, unless `confirmed` is false.
 */
export async function signUp(
  app: Express,
  role: "CUSTOMER" | "PROVIDER",
  name = `${role} ${++counter}`,
  { confirmed = true }: { confirmed?: boolean } = {},
) {
  const email = `${role.toLowerCase()}-${Date.now()}-${++counter}@example.com`;
  const res = await request(app).post("/api/auth/register").send({ name, email, password: "password123", role });
  if (res.status !== 201) throw new Error(`sign-up failed: ${res.status} ${JSON.stringify(res.body)}`);
  const cookie = res.headers["set-cookie"]?.[0]?.split(";")[0];
  if (!cookie) throw new Error("no session cookie");
  if (confirmed) await prisma.user.update({ where: { email }, data: { emailVerifiedAt: new Date() } });
  return { cookie, email, user: res.body.data };
}

/** Admins can't sign up: promote an account in the database, then sign in again for an admin session. */
export async function signUpAdmin(app: Express, name = "Ada Admin") {
  const account = await signUp(app, "CUSTOMER", name);
  await prisma.user.update({ where: { email: account.email }, data: { role: "ADMIN" } });
  const res = await request(app).post("/api/auth/login").send({ email: account.email, password: "password123" });
  if (res.status !== 200) throw new Error(`admin sign-in failed: ${res.status}`);
  const cookie = res.headers["set-cookie"]?.[0]?.split(";")[0] as string;
  return { ...account, cookie };
}

export async function createCategory(slug = "cleaning") {
  return prisma.category.create({ data: { name: slug[0].toUpperCase() + slug.slice(1), slug } });
}

export const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

/**
 * A start time `days` from today at hour:minute UTC: inside the default working hours
 * (8:00 to 20:00 UTC in tests), unlike inDays(), which is whatever time it is now.
 */
export function jobAt(days: number, hour = 10, minute = 0): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  date.setUTCHours(hour, minute, 0, 0);
  return date.toISOString();
}

export { prisma, request };
