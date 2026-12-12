import type { ProviderDetailDto } from "@servo/contracts";
import type { UseCase } from "../../common/use-case.interface.js";
import type { CatalogQueryService } from "../../ports/catalog-query.port.js";
import type { ProviderRepository } from "../../ports/provider-repository.port.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";
import { requireProviderForUser } from "./require-provider.js";

export interface GetMyProviderProfileUseCase extends UseCase<{ userId: string }, ProviderDetailDto> {}

export class GetMyProviderProfile implements GetMyProviderProfileUseCase {
  constructor(
    private readonly providers: ProviderRepository,
    private readonly catalog: CatalogQueryService,
  ) {}

  async execute({ userId }: { userId: string }): Promise<ProviderDetailDto> {
    const provider = await requireProviderForUser(this.providers, userId);
    const detail = await this.catalog.getProvider(provider.id, { includeInactive: true });
    if (!detail) throw new NotFoundError("Provider");
    return detail;
  }
}
