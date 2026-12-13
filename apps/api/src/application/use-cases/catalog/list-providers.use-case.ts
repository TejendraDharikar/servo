import type { Paginated, ProviderSummaryDto } from "@servo/contracts";
import type { UseCase } from "../../common/use-case.interface.js";
import type { CatalogQueryService, ProviderFilters } from "../../ports/catalog-query.port.js";

export interface ListProvidersUseCase extends UseCase<ProviderFilters, Paginated<ProviderSummaryDto>> {}

export class ListProviders implements ListProvidersUseCase {
  constructor(private readonly catalog: CatalogQueryService) {}

  execute(filters: ProviderFilters): Promise<Paginated<ProviderSummaryDto>> {
    return this.catalog.listProviders(filters);
  }
}
