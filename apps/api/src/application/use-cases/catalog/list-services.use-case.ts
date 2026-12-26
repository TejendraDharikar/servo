import type { Paginated, ServiceDto } from "@servo/contracts";
import type { UseCase } from "../../common/use-case.interface.js";
import type { AvailabilityRepository, SchedulingSettings } from "../../ports/availability.port.js";
import type { CatalogQueryService, ServiceFilters } from "../../ports/catalog-query.port.js";
import { SEARCH_CANDIDATE_LIMIT, nextFreeTimes, searchWindow, type SearchableService } from "./search-availability.js";

export interface ListServicesUseCase extends UseCase<ServiceFilters, Paginated<ServiceDto>> {}

const searchable = (service: ServiceDto): SearchableService => ({
  id: service.id,
  providerId: service.provider.id,
  durationMinutes: service.durationMinutes,
  hours: service.hours,
});

/**
 * Searches services. Every result says when it's next free. Searching by days, or sorting by
 * the soonest free time, reads the schedules of everything matching the other filters first
 * (up to SEARCH_CANDIDATE_LIMIT), then pages through what's left.
 */
export class ListServices implements ListServicesUseCase {
  constructor(
    private readonly catalog: CatalogQueryService,
    private readonly availability: AvailabilityRepository,
    private readonly settings: SchedulingSettings,
  ) {}

  async execute(filters: ServiceFilters): Promise<Paginated<ServiceDto>> {
    const window = searchWindow(filters, this.settings);
    const withTimes = async (services: ServiceDto[]) => {
      const times = await nextFreeTimes(this.availability, this.settings, services.map(searchable), window);
      return services.map((service) => ({ ...service, nextAvailableAt: times.get(service.id)?.toISOString() ?? null }));
    };

    if (!window.filtered && filters.sort !== "soonest") {
      const page = await this.catalog.listServices(filters);
      return { ...page, items: await withTimes(page.items) };
    }

    let services = await withTimes(await this.catalog.listServiceCandidates(filters, SEARCH_CANDIDATE_LIMIT));
    if (window.filtered) services = services.filter((service) => service.nextAvailableAt !== null);
    if (filters.sort === "soonest") {
      // Stable, so services free at the same time keep the rating order; none free go last.
      services = [...services].sort((a, b) => timeOf(a.nextAvailableAt) - timeOf(b.nextAvailableAt));
    }
    return pageOf(services, filters.page, filters.limit);
  }
}

const timeOf = (iso: string | null | undefined) => (iso ? new Date(iso).getTime() : Number.POSITIVE_INFINITY);

export function pageOf<T>(items: T[], page: number, limit: number): Paginated<T> {
  return {
    items: items.slice((page - 1) * limit, page * limit),
    total: items.length,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(items.length / limit)),
  };
}
