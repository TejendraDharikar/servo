import { prisma, type Prisma } from "@servo/database";
import type { ServiceRepository } from "../../application/ports/service-repository.port.js";
import { Service } from "../../domain/entities/service.entity.js";

const withHours = {
  hours: { select: { weekday: true, startMinute: true, endMinute: true }, orderBy: [{ weekday: "asc" }, { startMinute: "asc" }] },
} satisfies Prisma.ServiceInclude;

type ServiceRecord = Prisma.ServiceGetPayload<{ include: typeof withHours }>;

function toDomain(record: ServiceRecord): Service {
  return new Service({
    id: record.id,
    providerId: record.providerId,
    categoryId: record.categoryId,
    name: record.name,
    description: record.description,
    price: Number(record.price),
    durationMinutes: record.durationMinutes,
    imageUrl: record.imageUrl,
    isActive: record.isActive,
    hours: record.hours.length > 0 ? record.hours : null,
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
    durationMinutes: service.durationMinutes,
    imageUrl: service.imageUrl ?? null,
    isActive: service.isActive,
  };
}

/** Replaces a service's own hours (none: whenever the provider works). */
async function replaceHours(tx: Prisma.TransactionClient, service: Service): Promise<void> {
  await tx.serviceHours.deleteMany({ where: { serviceId: service.id } });
  if (service.hours) {
    await tx.serviceHours.createMany({ data: service.hours.map((h) => ({ serviceId: service.id, ...h })) });
  }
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
    const record = await prisma.service.findUnique({ where: { id }, include: withHours });
    return record ? toDomain(record) : null;
  }

  create(service: Service): Promise<Service> {
    return prisma.$transaction(async (tx) => {
      await tx.service.create({ data: { id: service.id, providerId: service.providerId, ...toData(service) } });
      await replaceHours(tx, service);
      await refreshStartingPrice(tx, service.providerId);
      return toDomain(await tx.service.findUniqueOrThrow({ where: { id: service.id }, include: withHours }));
    });
  }

  update(service: Service): Promise<Service> {
    return prisma.$transaction(async (tx) => {
      await tx.service.update({ where: { id: service.id }, data: toData(service) });
      await replaceHours(tx, service);
      await refreshStartingPrice(tx, service.providerId);
      return toDomain(await tx.service.findUniqueOrThrow({ where: { id: service.id }, include: withHours }));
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
