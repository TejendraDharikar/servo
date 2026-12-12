/**
 * Seeds demo categories, provider accounts and services. Safe to run repeatedly:
 * existing rows are matched (category by slug, user by email, service by provider + name) and updated.
 *
 *   npm run seed -w apps/api            (or: npm run db:seed from the repo root)
 *
 * Demo providers sign in with their seeded email and SEED_PASSWORD (default "password123").
 */
import "dotenv/config";
import { prisma } from "@servo/database";
import { BcryptPasswordHasher } from "../infrastructure/security/bcrypt-password-hasher.js";
import { seedData } from "./seed-data.js";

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

  for (const { providerKey, categorySlug, ...service } of seedData.services) {
    const providerId = providerIds.get(providerKey)!;
    const data = { ...service, categoryId: categoryIds.get(categorySlug)!, isActive: true };
    const existing = await prisma.service.findFirst({ where: { providerId, name: service.name } });
    if (existing) {
      await prisma.service.update({ where: { id: existing.id }, data });
    } else {
      await prisma.service.create({ data: { ...data, providerId } });
    }
  }

  // Keep each provider's starting price in line with their cheapest active service.
  for (const providerId of providerIds.values()) {
    const { _min } = await prisma.service.aggregate({
      where: { providerId, isActive: true },
      _min: { price: true },
    });
    await prisma.provider.update({ where: { id: providerId }, data: { startingPrice: _min.price } });
  }

  console.log(
    `Seeded ${seedData.categories.length} categories, ${seedData.providers.length} providers, ${seedData.services.length} services.`,
  );
  console.log(`Demo provider login: ${seedData.providers[0].email} / ${password}`);
}

main()
  .catch((error) => {
    console.error("Seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
