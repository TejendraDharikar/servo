/**
 * Seeds demo categories, providers, services, customers, completed bookings with reviews, and
 * a couple of late cancellations and no-shows. Safe to run repeatedly: existing rows are matched
 * (category by slug, user by email, service by provider + name, booking by customer + service +
 * time, a late cancellation or no-show by customer + service) and updated.
 *
 *   npm run seed -w apps/api            (or: npm run db:seed from the repo root)
 *
 * Demo users sign in with their seeded email and SEED_PASSWORD (default "password123").
 * Ratings, review counts and completed jobs are computed from the rows, never hard-coded.
 */
import "dotenv/config";
import { prisma } from "@servo/database";
import { CANCEL_WINDOW_HOURS } from "../domain/bookings/cancellation-rules.js";
import { BcryptPasswordHasher } from "../infrastructure/security/bcrypt-password-hasher.js";
import { rentalSeedData, seedData } from "./seed-data.js";

const DAY_MS = 24 * 60 * 60 * 1000;

async function main(): Promise<void> {
  const password = process.env.SEED_PASSWORD ?? "password123";
  const passwordHash = await new BcryptPasswordHasher().hash(password);

  const categoryIds = new Map<string, string>();
  for (const [position, category] of seedData.categories.entries()) {
    // New categories take their place in the list; existing ones keep the order an admin gave them.
    const record = await prisma.category.upsert({
      where: { slug: category.slug },
      create: { ...category, sortOrder: position },
      update: category,
    });
    categoryIds.set(category.slug, record.id);
  }

  const providerIds = new Map<string, string>();
  const cancelWindows = new Map<string, number>(); // provider id -> hours, from their policy
  for (const { key, name, email, ...profile } of seedData.providers) {
    // Verified on first seed; re-seeding keeps the original date unless the badge was removed.
    const created = { ...profile, verifiedAt: profile.isVerified ? new Date() : null };
    const updated = profile.isVerified ? profile : { ...profile, verifiedAt: null };
    const user = await prisma.user.upsert({
      where: { email },
      create: { name, email, passwordHash, role: "PROVIDER", emailVerifiedAt: new Date(), provider: { create: created } },
      update: { name, role: "PROVIDER", provider: { upsert: { create: created, update: updated } } },
      include: { provider: true },
    });
    providerIds.set(key, user.provider!.id);
    cancelWindows.set(user.provider!.id, CANCEL_WINDOW_HOURS[profile.cancellationPolicy]);
  }

  const services = new Map<string, { id: string; providerId: string; price: number; durationMinutes: number }>();
  for (const { providerKey, categorySlug, ...service } of seedData.services) {
    const providerId = providerIds.get(providerKey)!;
    const data = { ...service, categoryId: categoryIds.get(categorySlug)!, isActive: true };
    const existing = await prisma.service.findFirst({ where: { providerId, name: service.name } });
    const record = existing
      ? await prisma.service.update({ where: { id: existing.id }, data })
      : await prisma.service.create({ data: { ...data, providerId } });
    services.set(service.name, {
      id: record.id,
      providerId,
      price: service.price,
      durationMinutes: service.durationMinutes,
    });
  }

  const customers = new Map<string, { id: string; address: string }>();
  for (const { key, name, email, phone, address } of seedData.customers) {
    const user = await prisma.user.upsert({
      where: { email },
      create: { name, email, phone, passwordHash, role: "CUSTOMER", emailVerifiedAt: new Date() },
      update: { name, phone, role: "CUSTOMER" },
    });
    customers.set(key, { id: user.id, address });
  }

  // Past jobs: a completed booking per review, reviewed the day after the visit
  // (and replied to the day after that, for the few with a reply).
  for (const entry of seedData.reviews) {
    const { customerKey, serviceName, scheduledAt, rating, comment } = entry;
    const reply = "reply" in entry ? entry.reply : null;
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
          durationMinutes: service.durationMinutes,
          status: "COMPLETED",
          cancelWindowHours: cancelWindows.get(service.providerId),
          // Booked a few days ahead, completed when the visit ended: messages close 14 days after.
          createdAt: new Date(when.getTime() - 3 * DAY_MS),
          updatedAt: new Date(when.getTime() + service.durationMinutes * 60_000),
        },
      }));
    const reviewedAt = new Date(when.getTime() + DAY_MS);
    const replyFields = { reply, repliedAt: reply ? new Date(reviewedAt.getTime() + DAY_MS) : null };
    await prisma.review.upsert({
      where: { bookingId: booking.id },
      create: {
        bookingId: booking.id,
        customerId: customer.id,
        providerId: service.providerId,
        rating,
        comment,
        ...replyFields,
        createdAt: reviewedAt,
      },
      update: { rating, comment, ...replyFields },
    });
  }

  // Late cancellations: accepted jobs called off inside the provider's window, with a reason.
  for (const { customerKey, serviceName, daysAgo, hoursBefore, by, reason } of seedData.cancellations) {
    const customer = customers.get(customerKey)!;
    const service = services.get(serviceName)!;
    const scheduledAt = new Date(Date.now() - daysAgo * DAY_MS);
    scheduledAt.setUTCHours(10, 0, 0, 0);
    const cancelledAt = new Date(scheduledAt.getTime() - hoursBefore * 60 * 60 * 1000);
    const data = {
      scheduledAt,
      status: "CANCELLED" as const,
      cancelWindowHours: cancelWindows.get(service.providerId),
      cancelledAt,
      cancelledBy: by,
      cancelReason: reason,
      cancelledLate: true,
      createdAt: new Date(scheduledAt.getTime() - 7 * DAY_MS),
      updatedAt: cancelledAt,
    };
    const existing = await prisma.booking.findFirst({
      where: { customerId: customer.id, serviceId: service.id, status: "CANCELLED", cancelledLate: true },
    });
    if (existing) {
      await prisma.booking.update({ where: { id: existing.id }, data });
    } else {
      await prisma.booking.create({
        data: {
          ...data,
          customerId: customer.id,
          serviceId: service.id,
          providerId: service.providerId,
          address: customer.address,
          price: service.price,
          durationMinutes: service.durationMinutes,
        },
      });
    }
  }

  // No-shows: accepted jobs one side reported the other didn't turn up for, a couple of hours after.
  for (const { customerKey, serviceName, daysAgo, reportedBy, note, disputeNote } of seedData.noShows) {
    const customer = customers.get(customerKey)!;
    const service = services.get(serviceName)!;
    const scheduledAt = new Date(Date.now() - daysAgo * DAY_MS);
    scheduledAt.setUTCHours(10, 0, 0, 0);
    const reportedAt = new Date(scheduledAt.getTime() + 2 * 60 * 60 * 1000);
    const data = {
      scheduledAt,
      status: "NO_SHOW" as const,
      cancelWindowHours: cancelWindows.get(service.providerId),
      noShowReportedAt: reportedAt,
      noShowReportedBy: reportedBy,
      noShowNote: note,
      noShowDisputedAt: disputeNote ? new Date(reportedAt.getTime() + DAY_MS) : null,
      noShowDisputeNote: disputeNote,
      createdAt: new Date(scheduledAt.getTime() - 5 * DAY_MS),
      updatedAt: reportedAt,
    };
    const existing = await prisma.booking.findFirst({
      where: { customerId: customer.id, serviceId: service.id, status: "NO_SHOW" },
    });
    if (existing) {
      await prisma.booking.update({ where: { id: existing.id }, data });
    } else {
      await prisma.booking.create({
        data: {
          ...data,
          customerId: customer.id,
          serviceId: service.id,
          providerId: service.providerId,
          address: customer.address,
          price: service.price,
          durationMinutes: service.durationMinutes,
        },
      });
    }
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

  const rentals = await seedRentals();

  console.log(
    `Seeded ${seedData.categories.length} categories, ${seedData.providers.length} providers, ` +
      `${seedData.services.length} services, ${seedData.customers.length} customers, ${seedData.reviews.length} reviews, ` +
      `${seedData.cancellations.length} late cancellations, ${seedData.noShows.length} no-shows.`,
  );
  console.log(`Seeded ${rentals.hosts} hosts, ${rentals.listings} rooms, ${rentals.stays} stays.`);
  console.log(`Demo provider login: ${seedData.providers[0].email} / ${password}`);
  console.log(`Demo customer login: ${seedData.customers[0].email} / ${password}`);
}

/** Hosts (existing demo accounts), their rooms, and a couple of stays. */
async function seedRentals() {
  const findUserId = async (email: string) => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email }, select: { id: true } });
    return user.id;
  };

  const hostIds = new Map<string, string>();
  for (const { email, phone, about, isVerified } of rentalSeedData.hosts) {
    const userId = await findUserId(email);
    await prisma.user.update({ where: { id: userId }, data: { phone } });
    const host = await prisma.hostProfile.upsert({
      where: { userId },
      create: { userId, about, isVerified, verifiedAt: isVerified ? new Date() : null },
      update: { about, isVerified, ...(isVerified ? {} : { verifiedAt: null }) },
    });
    hostIds.set(email, host.id);
  }

  const listings = new Map<
    string,
    { id: string; hostId: string; price: number; stayType: string; deposit: number | null; houseRules: string | null }
  >();
  for (const { hostEmail, availableFrom, ...listing } of rentalSeedData.listings) {
    const hostId = hostIds.get(hostEmail)!;
    const data = { ...listing, photos: [...listing.photos], availableFrom: day(availableFrom), isActive: true };
    const existing = await prisma.roomListing.findFirst({ where: { hostId, title: listing.title } });
    const record = existing
      ? await prisma.roomListing.update({ where: { id: existing.id }, data })
      : await prisma.roomListing.create({ data: { ...data, hostId } });
    listings.set(listing.title, {
      id: record.id,
      hostId,
      price: listing.price,
      stayType: listing.stayType,
      deposit: listing.deposit,
      houseRules: listing.houseRules,
    });
  }

  for (const stay of rentalSeedData.stays) {
    const { renterEmail, listingTitle, startDate, endDate, status, message } = stay;
    const listing = listings.get(listingTitle)!;
    const renterId = await findUserId(renterEmail);
    const start = day(startDate);
    const end = day(endDate);
    const units =
      listing.stayType === "NIGHTLY"
        ? Math.round((end.getTime() - start.getTime()) / DAY_MS)
        : (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + (end.getUTCMonth() - start.getUTCMonth());
    const match = { renterId, listingId: listing.id, startDate: start };
    const data = {
      ...match,
      hostId: listing.hostId,
      endDate: end,
      stayType: listing.stayType as "MONTHLY" | "NIGHTLY",
      price: listing.price,
      total: listing.price * units,
      deposit: listing.deposit,
      houseRules: listing.houseRules,
      message,
      status,
      // Ended stays end on their move-out day.
      endedAt: status === "ENDED" ? end : null,
    };
    const existing = await prisma.rentalRequest.findFirst({ where: match });
    const rental = existing
      ? await prisma.rentalRequest.update({ where: { id: existing.id }, data })
      : await prisma.rentalRequest.create({ data });

    // Both sides reviewed the day after, so both reviews are published.
    if ("reviews" in stay) {
      const publishedAt = new Date(end.getTime() + DAY_MS);
      for (const [author, review] of [
        ["RENTER", stay.reviews.renter],
        ["HOST", stay.reviews.host],
      ] as const) {
        const fields = { rating: review.rating, comment: review.comment, publishedAt };
        await prisma.stayReview.upsert({
          where: { rentalId_author: { rentalId: rental.id, author } },
          create: {
            ...fields,
            rentalId: rental.id,
            author,
            listingId: listing.id,
            hostId: listing.hostId,
            renterId,
            createdAt: publishedAt,
          },
          update: fields,
        });
      }
    }
  }

  return {
    hosts: rentalSeedData.hosts.length,
    listings: rentalSeedData.listings.length,
    stays: rentalSeedData.stays.length,
  };
}

function day(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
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
