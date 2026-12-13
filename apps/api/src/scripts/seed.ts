/**
 * Seeds demo categories, providers, services, customers, and completed bookings with reviews.
 * Safe to run repeatedly: existing rows are matched (category by slug, user by email,
 * service by provider + name, booking by customer + service + time) and updated.
 *
 *   npm run seed -w apps/api            (or: npm run db:seed from the repo root)
 *
 * Demo users sign in with their seeded email and SEED_PASSWORD (default "password123").
 * Ratings, review counts and completed jobs are computed from the rows, never hard-coded.
 */
import "dotenv/config";
import { prisma } from "@servo/database";
import { BcryptPasswordHasher } from "../infrastructure/security/bcrypt-password-hasher.js";
import { seedData } from "./seed-data.js";

const DAY_MS = 24 * 60 * 60 * 1000;

async function main(): Promise<void> {
  const password = process.env.SEED_PASSWORD ?? "password123";
  const passwordHash = await new BcryptPasswordHasher().hash(password);

  const categoryIds = new Map<string, string>();
  for (const category of seedData.categories) {
    const record = await prisma.category.upsert({
      where: { slug: category.slug },
      create: category,
      update: category,
    });
    categoryIds.set(category.slug, record.id);
  }

  const providerIds = new Map<string, string>();
  for (const { key, name, email, ...profile } of seedData.providers) {
    const user = await prisma.user.upsert({
      where: { email },
      create: { name, email, passwordHash, role: "PROVIDER", provider: { create: profile } },
      update: { name, role: "PROVIDER", provider: { upsert: { create: profile, update: profile } } },
      include: { provider: true },
    });
    providerIds.set(key, user.provider!.id);
  }

  const services = new Map<string, { id: string; providerId: string; price: number }>();
  for (const { providerKey, categorySlug, ...service } of seedData.services) {
    const providerId = providerIds.get(providerKey)!;
    const data = { ...service, categoryId: categoryIds.get(categorySlug)!, isActive: true };
    const existing = await prisma.service.findFirst({ where: { providerId, name: service.name } });
    const record = existing
      ? await prisma.service.update({ where: { id: existing.id }, data })
      : await prisma.service.create({ data: { ...data, providerId } });
    services.set(service.name, { id: record.id, providerId, price: service.price });
  }

  const customers = new Map<string, { id: string; address: string }>();
  for (const { key, name, email, phone, address } of seedData.customers) {
    const user = await prisma.user.upsert({
      where: { email },
      create: { name, email, phone, passwordHash, role: "CUSTOMER" },
      update: { name, phone, role: "CUSTOMER" },
    });
    customers.set(key, { id: user.id, address });
  }

  // Past jobs: a completed booking per review, reviewed the day after the visit.
  for (const { customerKey, serviceName, scheduledAt, rating, comment } of seedData.reviews) {
    const customer = customers.get(customerKey)!;
    const service = services.get(serviceName)!;
    const when = new Date(scheduledAt);
    const match = { customerId: customer.id, serviceId: service.id, scheduledAt: when };
    const booking =
      (await prisma.booking.findFirst({ where: match })) ??
      (await prisma.booking.create({
        data: {
          ...match,
          providerId: service.providerId,
          address: customer.address,
          price: service.price,
          status: "COMPLETED",
        },
      }));
    const reviewedAt = new Date(when.getTime() + DAY_MS);
    await prisma.review.upsert({
      where: { bookingId: booking.id },
      create: {
        bookingId: booking.id,
        customerId: customer.id,
        providerId: service.providerId,
        rating,
        comment,
        createdAt: reviewedAt,
      },
      update: { rating, comment },
    });
  }

  // Derived numbers: starting price, completed jobs, and ratings from the real rows.
  for (const providerId of providerIds.values()) {
    const [price, completedJobs, reviews] = await Promise.all([
      prisma.service.aggregate({ where: { providerId, isActive: true }, _min: { price: true } }),
      prisma.booking.count({ where: { providerId, status: "COMPLETED" } }),
      prisma.review.aggregate({ where: { providerId }, _avg: { rating: true }, _count: true }),
    ]);
    await prisma.provider.update({
      where: { id: providerId },
      data: {
        startingPrice: price._min.price,
        completedJobs,
        rating: roundRating(reviews._avg.rating),
        reviewsCount: reviews._count,
      },
    });
  }
  for (const { id } of services.values()) {
    const reviews = await prisma.review.aggregate({
      where: { booking: { serviceId: id } },
      _avg: { rating: true },
      _count: true,
    });
    await prisma.service.update({
      where: { id },
      data: { rating: roundRating(reviews._avg.rating), reviewsCount: reviews._count },
    });
  }

  console.log(
    `Seeded ${seedData.categories.length} categories, ${seedData.providers.length} providers, ` +
      `${seedData.services.length} services, ${seedData.customers.length} customers, ${seedData.reviews.length} reviews.`,
  );
  console.log(`Demo provider login: ${seedData.providers[0].email} / ${password}`);
  console.log(`Demo customer login: ${seedData.customers[0].email} / ${password}`);
}

function roundRating(average: number | null): number {
  return average === null ? 0 : Math.round(average * 100) / 100;
}

main()
  .catch((error) => {
    console.error("Seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
