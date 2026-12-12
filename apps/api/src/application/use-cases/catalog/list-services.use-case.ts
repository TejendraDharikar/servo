import type { Paginated, ServiceDto } from "@servo/contracts";
import type { UseCase } from "../../common/use-case.interface.js";
import type { CatalogQueryService, ServiceFilters } from "../../ports/catalog-query.port.js";

export interface ListServicesUseCase extends UseCase<ServiceFilters, Paginated<ServiceDto>> {}

export class ListServices implements ListServicesUseCase {
  constructor(private readonly catalog: CatalogQueryService) {}

  execute(filters: ServiceFilters): Promise<Paginated<ServiceDto>> {
    return this.catalog.listServices(filters);
  }
}
