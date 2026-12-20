import { prisma, type Provider as PrismaProvider } from "@servo/database";
import type { ProviderRepository } from "../../application/ports/provider-repository.port.js";
import { Provider } from "../../domain/entities/provider.entity.js";

function toDomain(record: PrismaProvider): Provider {
  return new Provider({
    id: record.id,
    userId: record.userId,
    profession: record.profession,
    bio: record.bio,
    location: record.location,
    avatarUrl: record.avatarUrl,
    isVerified: record.isVerified,
    rating: record.rating,
    cancellationPolicy: record.cancellationPolicy,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  });
}

export class PrismaProviderRepository implements ProviderRepository {
  async findById(id: string): Promise<Provider | null> {
    const record = await prisma.provider.findUnique({ where: { id } });
    return record ? toDomain(record) : null;
  }

  async findByUserId(userId: string): Promise<Provider | null> {
    const record = await prisma.provider.findUnique({ where: { userId } });
    return record ? toDomain(record) : null;
  }

  async update(provider: Provider): Promise<Provider> {
    const record = await prisma.provider.update({
      where: { id: provider.id },
      // Only profile fields are writable here; verification and stats are managed elsewhere.
      data: {
        profession: provider.profession ?? null,
        bio: provider.bio ?? null,
        location: provider.location ?? null,
        avatarUrl: provider.avatarUrl ?? null,
        cancellationPolicy: provider.cancellationPolicy,
      },
    });
    return toDomain(record);
  }
}
