import type { Paginated, ProviderSummaryDto } from "@servo/contracts";
import type { UseCase } from "../../common/use-case.interface.js";
import type { AvailabilityRepository, SchedulingSettings } from "../../ports/availability.port.js";
import type { CatalogQueryService, ProviderFilters } from "../../ports/catalog-query.port.js";
import { SEARCH_CANDIDATE_LIMIT, nextFreeTimes, searchWindow } from "./search-availability.js";
import { pageOf } from "./list-services.use-case.js";

export interface ListProvidersUseCase extends UseCase<ProviderFilters, Paginated<ProviderSummaryDto>> {}

/**
 * Searches pros. With days to search, only pros with a free time then for at least one of
 * their services that matches the other filters (category, price) are listed.
 */
export class ListProviders implements ListProvidersUseCase {
  constructor(
    private readonly catalog: CatalogQueryService,
    private readonly availability: AvailabilityRepository,
    private readonly settings: SchedulingSettings,
  ) {}

  async execute(filters: ProviderFilters): Promise<Paginated<ProviderSummaryDto>> {
    const window = searchWindow(filters, this.settings);
    if (!window.filtered) return this.catalog.listProviders(filters);

    const candidates = await this.catalog.listProviderCandidates(filters, SEARCH_CANDIDATE_LIMIT);
    const times = await nextFreeTimes(this.availability, this.settings, candidates.flatMap((c) => c.services), window);
    const free = candidates.filter((c) => c.services.some((service) => times.get(service.id)));
    return pageOf(
      free.map((c) => c.provider),
      filters.page,
      filters.limit,
    );
  }
}
