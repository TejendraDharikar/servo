import { env } from "./infrastructure/config/env.js";
import { createApp } from "./app.js";
import { CheckDatabaseHealth } from "./application/use-cases/health/check-database-health.use-case.js";
import { PrismaDatabaseHealthChecker } from "./infrastructure/database/prisma-database-health-checker.js";
import { PrismaUserRepository } from "./infrastructure/repositories/prisma-user.repository.js";
import { PrismaProviderRepository } from "./infrastructure/repositories/prisma-provider.repository.js";
import { PrismaServiceRepository } from "./infrastructure/repositories/prisma-service.repository.js";
import { PrismaCategoryRepository } from "./infrastructure/repositories/prisma-category.repository.js";
import { PrismaCatalogQueryService } from "./infrastructure/repositories/prisma-catalog-query.service.js";
import { PrismaBookingRepository } from "./infrastructure/repositories/prisma-booking.repository.js";
import { PrismaBookingQueryService } from "./infrastructure/repositories/prisma-booking-query.service.js";
import { PrismaReviewRepository } from "./infrastructure/repositories/prisma-review.repository.js";
import {
  PrismaHostRepository,
  PrismaListingRepository,
  PrismaRentalRepository,
  PrismaStayReviewRepository,
  PrismaListingReportRepository,
} from "./infrastructure/repositories/prisma-rental.repositories.js";
import { PrismaRentalQueryService } from "./infrastructure/repositories/prisma-rental-query.service.js";
import { PrismaModerationRepository } from "./infrastructure/repositories/prisma-moderation.repository.js";
import { PrismaAdminQueryService } from "./infrastructure/repositories/prisma-admin-query.service.js";
import { PrismaAccountRepository } from "./infrastructure/repositories/prisma-account.repository.js";
import { PrismaPasswordResetRepository } from "./infrastructure/repositories/prisma-password-reset.repository.js";
import { PrismaEmailVerificationRepository } from "./infrastructure/repositories/prisma-email-verification.repository.js";
import { PrismaMessageRepository } from "./infrastructure/repositories/prisma-message.repository.js";
import { PrismaUploadedPhotoRepository } from "./infrastructure/repositories/prisma-uploaded-photo.repository.js";
import { SweepPhotos } from "./application/use-cases/photos/sweep-photos.use-case.js";
import { SendReminders } from "./application/use-cases/reminders/send-reminders.use-case.js";
import { PrismaReminderRepository } from "./infrastructure/repositories/prisma-reminder.repository.js";
import { PrismaEmailPreferenceRepository } from "./infrastructure/repositories/prisma-email-preference.repository.js";
import { PrismaSavedRepository } from "./infrastructure/repositories/prisma-saved.repository.js";
import { PrismaCalendarFeedRepository } from "./infrastructure/repositories/prisma-calendar-feed.repository.js";
import { HmacCalendarFeedLinks } from "./infrastructure/email/hmac-calendar-feed-links.js";
import { HmacUnsubscribeLinks } from "./infrastructure/email/hmac-unsubscribe-links.js";
import { BcryptPasswordHasher } from "./infrastructure/security/bcrypt-password-hasher.js";
import { JwtTokenService } from "./infrastructure/security/jwt-token-service.js";
import { parseDurationMs } from "./infrastructure/config/duration.js";
import { createRateLimiters, noRateLimits } from "./presentation/middleware/rate-limit.middleware.js";
import { createLogger } from "./infrastructure/observability/logger.js";
import { logErrorReporter } from "./infrastructure/observability/error-reporter.js";
import {
  combineReporters,
  flushSentry,
  initSentry,
  reportCrash,
  sentryErrorReporter,
} from "./infrastructure/observability/sentry-error-reporter.js";
import { EmailNotifications } from "./application/notifications/notifier.js";
import { InAppNotifications, allOf } from "./application/notifications/in-app-notifications.js";
import { PruneNotifications } from "./application/use-cases/notifications/notifications.use-cases.js";
import { PrismaNotificationRepository } from "./infrastructure/repositories/prisma-notification.repository.js";
import { PrismaBookingSeriesRepository } from "./infrastructure/repositories/prisma-booking-series.repository.js";
import { ResendEmailSender } from "./infrastructure/email/resend-email-sender.js";
import { LogEmailSender } from "./infrastructure/email/log-email-sender.js";
import { SmtpEmailSender } from "./infrastructure/email/smtp-email-sender.js";
import { PrismaRecipientDirectory } from "./infrastructure/repositories/prisma-recipient-directory.js";
import { PrismaAvailabilityRepository } from "./infrastructure/repositories/prisma-availability.repository.js";
import path from "node:path";
import type { PhotoStorage } from "./application/ports/photo-storage.port.js";
import { LocalPhotoStorage } from "./infrastructure/photos/local-photo-storage.js";
import { S3PhotoStorage } from "./infrastructure/photos/s3-photo-storage.js";
import { CloudinaryPhotoStorage, parseCloudinaryUrl } from "./infrastructure/photos/cloudinary-photo-storage.js";

// Composition Root: Wire dependencies
// Readable logs while developing (pino-pretty is a dev dependency); JSON lines everywhere else.
const logger = createLogger({ level: env.LOG_LEVEL, pretty: env.NODE_ENV === "development" });

// Unexpected errors always go to the log, and to Sentry as well when it's set up.
const sentryEnabled = Boolean(env.SENTRY_DSN);
if (env.SENTRY_DSN) {
  initSentry({
    dsn: env.SENTRY_DSN,
    environment: env.SENTRY_ENVIRONMENT ?? env.NODE_ENV,
    release: env.SENTRY_RELEASE ?? env.RENDER_GIT_COMMIT,
  });
  logger.info("Errors are reported to Sentry");
} else if (env.NODE_ENV === "production") {
  logger.warn("SENTRY_DSN is not set: unexpected errors are only written to the log");
}
const errorReporter = sentryEnabled
  ? combineReporters(logErrorReporter(logger), sentryErrorReporter)
  : logErrorReporter(logger);

const databaseHealthChecker = new PrismaDatabaseHealthChecker();
const checkDatabaseHealth = new CheckDatabaseHealth(databaseHealthChecker);

const tokenTtlMs = parseDurationMs(env.JWT_EXPIRES_IN);

const accounts = new PrismaAccountRepository();

const emailSender =
  env.RESEND_API_KEY && env.EMAIL_FROM
    ? new ResendEmailSender(env.RESEND_API_KEY, env.EMAIL_FROM)
    : env.SMTP_URL
      ? new SmtpEmailSender(env.SMTP_URL, env.EMAIL_FROM ?? "Servo <no-reply@servo.localhost>")
      : new LogEmailSender(logger);
if (!env.RESEND_API_KEY) {
  logger.warn(env.SMTP_URL ? "RESEND_API_KEY is not set: emails go through SMTP_URL" : "RESEND_API_KEY is not set: emails will be logged, not sent");
}
const recipientDirectory = new PrismaRecipientDirectory();
const unsubscribeLinks = new HmacUnsubscribeLinks(env.JWT_SECRET);
const emailNotifications = new EmailNotifications(
  emailSender,
  recipientDirectory,
  { appUrl: env.APP_URL, timeZone: env.APP_TIME_ZONE },
  (err, { subject }) => logger.error({ err, subject }, "Email failed to send"),
  unsubscribeLinks,
);
// The bell gets the same events, saved next to the email being sent.
const notificationRepository = new PrismaNotificationRepository();
const notifications = allOf(
  [
    emailNotifications,
    new InAppNotifications(recipientDirectory, notificationRepository, { timeZone: env.APP_TIME_ZONE }, (err, { title }) =>
      logger.error({ err, title }, "Notification failed to save"),
    ),
  ],
  (err) => logger.error({ err }, "Notification failed"),
);

// Photos: Cloudinary or a bucket when one is configured, else a folder on this machine
// served by the API.
let photoStorage: PhotoStorage;
let photoDirectory: string | undefined;
const cloudinary = env.CLOUDINARY_URL ? parseCloudinaryUrl(env.CLOUDINARY_URL) : null;
if (cloudinary) {
  photoStorage = new CloudinaryPhotoStorage(cloudinary);
  logger.info({ cloudName: cloudinary.cloudName }, "Photos are stored in Cloudinary");
} else if (env.S3_BUCKET && env.S3_ENDPOINT && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY && env.PHOTO_PUBLIC_URL) {
  photoStorage = new S3PhotoStorage({
    endpoint: env.S3_ENDPOINT,
    bucket: env.S3_BUCKET,
    region: env.S3_REGION,
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    publicUrl: env.PHOTO_PUBLIC_URL,
  });
} else {
  photoDirectory = path.resolve(env.PHOTO_DIR);
  photoStorage = new LocalPhotoStorage(
    photoDirectory,
    env.PHOTO_PUBLIC_URL ?? `http://localhost:${env.PORT}/api/photos`,
  );
  if (env.NODE_ENV === "production") {
    logger.warn(
      { photoDirectory },
      "Neither CLOUDINARY_URL nor S3_BUCKET is set: photos are stored on this machine and are lost if its disk is wiped",
    );
    if (!env.PHOTO_PUBLIC_URL) {
      logger.warn("PHOTO_PUBLIC_URL is not set: photo links point at localhost and won't load for visitors");
    }
  }
}

const uploadedPhotoRepository = new PrismaUploadedPhotoRepository();

const app = createApp({
  checkDatabaseHealth,
  userRepository: new PrismaUserRepository(),
  passwordHasher: new BcryptPasswordHasher(),
  tokenService: new JwtTokenService(env.JWT_SECRET, Math.floor(tokenTtlMs / 1000)),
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
  recipientDirectory,
  sessionStore: accounts,
  availabilityRepository: new PrismaAvailabilityRepository(),
  scheduling: { timeZone: env.APP_TIME_ZONE },
  photoStorage,
  uploadedPhotoRepository,
  emailPreferenceRepository: new PrismaEmailPreferenceRepository(),
  savedRepository: new PrismaSavedRepository(),
  notificationRepository,
  bookingSeriesRepository: new PrismaBookingSeriesRepository(),
  calendarFeedRepository: new PrismaCalendarFeedRepository(),
  calendarFeedLinks: new HmacCalendarFeedLinks(env.JWT_SECRET),
  appUrl: env.APP_URL,
  unsubscribeLinks,
  photoDirectory,
  auth: {
    cookieName: env.AUTH_COOKIE_NAME,
    cookieMaxAgeMs: tokenTtlMs,
    secureCookies: env.NODE_ENV === "production",
  },
  corsOrigin: env.CORS_ORIGIN,
  trustProxy: env.TRUST_PROXY,
  rateLimiters: env.RATE_LIMIT === "true" ? createRateLimiters() : noRateLimits,
  logger,
  errorReporter,
  notifications,
});

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, env: env.NODE_ENV }, `Servo API listening on http://localhost:${env.PORT}`);
});

// Hourly jobs, first run shortly after start: delete uploaded photos nobody has used for a day,
// send the reminders that are due, and delete notifications older than 90 days.
const photoSweep = new SweepPhotos(photoStorage, uploadedPhotoRepository, undefined, (error, photo) =>
  logger.warn({ err: error, photo: photo.name }, "Couldn't delete an unused photo; trying again tomorrow"),
);
const reminders = new SendReminders(
  new PrismaReminderRepository(),
  new PrismaBookingQueryService(),
  new PrismaRentalQueryService(),
  notifications,
  env.APP_TIME_ZONE,
);
async function hourly(name: string, job: () => Promise<object>) {
  try {
    const result = await job();
    if (Object.values(result).some(Boolean)) logger.info(result, `${name} done`);
  } catch (error) {
    // Logged, and sent to Sentry when it's set up.
    errorReporter.report(error, { path: name });
  }
}
async function runHourlyJobs() {
  await hourly("Photo sweep", () => photoSweep.execute());
  await hourly("Reminders", () => reminders.execute());
  await hourly("Notification cleanup", () => new PruneNotifications(notificationRepository).execute());
}
setTimeout(runHourlyJobs, 60_000).unref();
setInterval(runHourlyJobs, 60 * 60_000).unref();

// Graceful shutdown handling
function gracefulShutdown(signal: string) {
  logger.info({ signal }, "Shutting down gracefully");
  server.close(async () => {
    logger.info("HTTP server closed");
    if (sentryEnabled) await flushSentry();
    process.exit(0);
  });

  // Force exit after 10s if connections remain open
  setTimeout(() => {
    logger.error("Forcefully shutting down after timeout");
    process.exit(1);
  }, 10000).unref();
}

process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));

// Last line of defence: record crashes before the process exits (Docker then restarts it).
async function crash(error: unknown, message: string) {
  logger.fatal({ err: error }, message);
  if (sentryEnabled) await reportCrash(error).catch(() => undefined);
  process.exit(1);
}
process.on("unhandledRejection", (reason) => void crash(reason, "Unhandled promise rejection"));
process.on("uncaughtException", (error) => void crash(error, "Uncaught exception"));
