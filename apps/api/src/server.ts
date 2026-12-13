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
import { BcryptPasswordHasher } from "./infrastructure/security/bcrypt-password-hasher.js";
import { JwtTokenService } from "./infrastructure/security/jwt-token-service.js";
import { parseDurationMs } from "./infrastructure/config/duration.js";
import { createRateLimiters, noRateLimits } from "./presentation/middleware/rate-limit.middleware.js";

// Composition Root: Wire dependencies
const databaseHealthChecker = new PrismaDatabaseHealthChecker();
const checkDatabaseHealth = new CheckDatabaseHealth(databaseHealthChecker);

const tokenTtlMs = parseDurationMs(env.JWT_EXPIRES_IN);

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
  auth: {
    cookieName: env.AUTH_COOKIE_NAME,
    cookieMaxAgeMs: tokenTtlMs,
    secureCookies: env.NODE_ENV === "production",
  },
  corsOrigin: env.CORS_ORIGIN,
  trustProxy: env.TRUST_PROXY,
  rateLimiters: env.RATE_LIMIT === "true" ? createRateLimiters() : noRateLimits,
});

const server = app.listen(env.PORT, () => {
  console.log(`🚀 Servo API running in ${env.NODE_ENV} mode on http://localhost:${env.PORT}`);
});

// Graceful shutdown handling
function gracefulShutdown(signal: string) {
  console.log(`\nReceived ${signal}. Shutting down gracefully...`);
  server.close(() => {
    console.log("HTTP server closed.");
    process.exit(0);
  });

  // Force exit after 10s if connections remain open
  setTimeout(() => {
    console.error("Forcefully shutting down after timeout.");
    process.exit(1);
  }, 10000).unref();
}

process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
