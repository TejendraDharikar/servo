import { prisma, type User as PrismaUser } from "@servo/database";
import type { UserRepository } from "../../application/ports/user-repository.port.js";
import { User } from "../../domain/entities/user.entity.js";
import { UserRole } from "../../domain/enums/user-role.enum.js";

function toDomain(record: PrismaUser): User {
  return new User({
    id: record.id,
    name: record.name,
    email: record.email,
    passwordHash: record.passwordHash,
    phone: record.phone,
    role: record.role as UserRole,
    sessionVersion: record.sessionVersion,
    deletedAt: record.deletedAt,
    emailVerifiedAt: record.emailVerifiedAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  });
}

export class PrismaUserRepository implements UserRepository {
  async findById(id: string): Promise<User | null> {
    const record = await prisma.user.findUnique({ where: { id } });
    return record ? toDomain(record) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const record = await prisma.user.findUnique({ where: { email } });
    return record ? toDomain(record) : null;
  }

  async create(user: User): Promise<User> {
    const record = await prisma.user.create({
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        passwordHash: user.passwordHash,
        phone: user.phone ?? null,
        role: user.role,
        ...(user.role === UserRole.PROVIDER ? { provider: { create: {} } } : {}),
      },
    });
    return toDomain(record);
  }

  async update(user: User): Promise<User> {
    const record = await prisma.user.update({
      where: { id: user.id },
      data: {
        name: user.name,
        email: user.email,
        passwordHash: user.passwordHash,
        phone: user.phone ?? null,
        role: user.role,
      },
    });
    return toDomain(record);
  }

  async delete(id: string): Promise<void> {
    await prisma.user.delete({ where: { id } });
  }
}
