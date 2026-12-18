import type { ServiceDto, UpdateServiceRequest } from "@servo/contracts";
import type { UseCase } from "../../common/use-case.interface.js";
import type { CatalogQueryService } from "../../ports/catalog-query.port.js";
import type { CategoryRepository } from "../../ports/category-repository.port.js";
import type { ProviderRepository } from "../../ports/provider-repository.port.js";
import type { ServiceRepository } from "../../ports/service-repository.port.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";
import { ValidationError } from "../../../domain/errors/validation.error.js";
import { requireProviderForUser } from "../providers/require-provider.js";

export type UpdateServiceInput = UpdateServiceRequest & { userId: string; serviceId: string };

export interface UpdateServiceUseCase extends UseCase<UpdateServiceInput, ServiceDto> {}

export class UpdateService implements UpdateServiceUseCase {
  constructor(
    private readonly providers: ProviderRepository,
    private readonly services: ServiceRepository,
    private readonly categories: CategoryRepository,
    private readonly catalog: CatalogQueryService,
  ) {}

  async execute({ userId, serviceId, ...changes }: UpdateServiceInput): Promise<ServiceDto> {
    const provider = await requireProviderForUser(this.providers, userId);
    const service = await this.services.findById(serviceId);

    // Report someone else's service as missing rather than forbidden, so ids can't be probed.
    if (!service || !service.isOwnedBy(provider.id)) {
      throw new NotFoundError("Service");
    }

    // A hidden category takes no new services, but one already in it may stay.
    if (
      changes.categoryId &&
      changes.categoryId !== service.categoryId &&
      !(await this.categories.isOpen(changes.categoryId))
    ) {
      throw new ValidationError("Choose one of the listed categories.");
    }

    service.update(changes);
    await this.services.update(service);

    const dto = await this.catalog.getService(service.id, { includeInactive: true });
    if (!dto) throw new NotFoundError("Service");
    return dto;
  }
}
