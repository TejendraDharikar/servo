import type { ServiceDto } from "@servo/contracts";
import type { UseCase } from "../../common/use-case.interface.js";
import type { CatalogQueryService } from "../../ports/catalog-query.port.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";

export interface GetServiceUseCase extends UseCase<{ id: string }, ServiceDto> {}

export class GetService implements GetServiceUseCase {
  constructor(private readonly catalog: CatalogQueryService) {}

  async execute({ id }: { id: string }): Promise<ServiceDto> {
    const service = await this.catalog.getService(id);
    if (!service) throw new NotFoundError("Service");
    return service;
  }
}
