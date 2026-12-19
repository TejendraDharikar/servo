import { randomUUID } from "node:crypto";
import type { CreateServiceRequest, ServiceDto } from "@servo/contracts";
import type { UseCase } from "../../common/use-case.interface.js";
import type { CatalogQueryService } from "../../ports/catalog-query.port.js";
import type { CategoryRepository } from "../../ports/category-repository.port.js";
import type { ProviderRepository } from "../../ports/provider-repository.port.js";
import type { ServiceRepository } from "../../ports/service-repository.port.js";
import type { UserRepository } from "../../ports/user-repository.port.js";
import { requireConfirmedEmail } from "../auth/email-verification.use-cases.js";
import { Service } from "../../../domain/entities/service.entity.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";
import { ValidationError } from "../../../domain/errors/validation.error.js";
import { DEFAULT_JOB_MINUTES } from "../../../domain/scheduling/availability.js";
import { requireProviderForUser } from "../providers/require-provider.js";

export type CreateServiceInput = CreateServiceRequest & { userId: string };

export interface CreateServiceUseCase extends UseCase<CreateServiceInput, ServiceDto> {}

export class CreateService implements CreateServiceUseCase {
  constructor(
    private readonly providers: ProviderRepository,
    private readonly services: ServiceRepository,
    private readonly categories: CategoryRepository,
    private readonly catalog: CatalogQueryService,
    private readonly users: UserRepository,
  ) {}

  async execute({ userId, ...input }: CreateServiceInput): Promise<ServiceDto> {
    const provider = await requireProviderForUser(this.providers, userId);
    await requireConfirmedEmail(this.users, userId, "publish services");

    if (!(await this.categories.isOpen(input.categoryId))) {
      throw new ValidationError("Choose one of the listed categories.");
    }

    const now = new Date();
    const service = new Service({
      id: randomUUID(),
      providerId: provider.id,
      categoryId: input.categoryId,
      name: input.name,
      description: input.description ?? null,
      price: input.price,
      durationMinutes: input.durationMinutes ?? DEFAULT_JOB_MINUTES,
      imageUrl: input.imageUrl ?? null,
      isActive: true,
      hours: input.hours ?? null,
      createdAt: now,
      updatedAt: now,
    });

    await this.services.create(service);

    const dto = await this.catalog.getService(service.id, { includeInactive: true });
    if (!dto) throw new NotFoundError("Service");
    return dto;
  }
}
