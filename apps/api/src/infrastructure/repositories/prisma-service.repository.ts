import { prisma, type Prisma, type Service as PrismaService } from "@servo/database";
import type { ServiceRepository } from "../../application/ports/service-repository.port.js";
import { Service } from "../../domain/entities/service.entity.js";

function toDomain(record: PrismaService): Service {
  return new Service({
    id: record.id,
    providerId: record.providerId,
    categoryId: record.categoryId,
    name: record.name,
    description: record.description,
    price: Number(record.price),
    durationEstimate: record.durationEstimate,
    imageUrl: record.imageUrl,
    isActive: record.isActive,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  });
}

function toData(service: Service) {
  return {
    categoryId: service.categoryId,
    name: service.name.trim(),
    description: service.description ?? null,
    price: service.price,
    durationEstimate: service.durationEstimate ?? null,
    imageUrl: service.imageUrl ?? null,
    isActive: service.isActive,
  };
}

/** Keeps Provider.startingPrice equal to the cheapest active service. */
async function refreshStartingPrice(tx: Prisma.TransactionClient, providerId: string): Promise<void> {
  const { _min } = await tx.service.aggregate({
    where: { providerId, isActive: true },
    _min: { price: true },
  });
  await tx.provider.update({
    where: { id: providerId },
    data: { startingPrice: _min.price },
  });
}

export class PrismaServiceRepository implements ServiceRepository {
  async findById(id: string): Promise<Service | null> {
    const record = await prisma.service.findUnique({ where: { id } });
    return record ? toDomain(record) : null;
  }

  create(service: Service): Promise<Service> {
    return prisma.$transaction(async (tx) => {
      const record = await tx.service.create({
        data: { id: service.id, providerId: service.providerId, ...toData(service) },
      });
      await refreshStartingPrice(tx, record.providerId);
      return toDomain(record);
    });
  }

  update(service: Service): Promise<Service> {
    return prisma.$transaction(async (tx) => {
      const record = await tx.service.update({ where: { id: service.id }, data: toData(service) });
      await refreshStartingPrice(tx, record.providerId);
      return toDomain(record);
    });
  }

  async delete(id: string): Promise<void> {
    await prisma.$transaction(async (tx) => {
      const record = await tx.service.delete({ where: { id } });
      await refreshStartingPrice(tx, record.providerId);
    });
  }

  async hasBookings(id: string): Promise<boolean> {
    const count = await prisma.booking.count({ where: { serviceId: id }, take: 1 });
    return count > 0;
  }
}
