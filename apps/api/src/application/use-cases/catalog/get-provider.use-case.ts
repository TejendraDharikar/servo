import type { ProviderDetailDto } from "@servo/contracts";
import type { UseCase } from "../../common/use-case.interface.js";
import type { CatalogQueryService } from "../../ports/catalog-query.port.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";

export interface GetProviderUseCase extends UseCase<{ id: string }, ProviderDetailDto> {}

export class GetProvider implements GetProviderUseCase {
  constructor(private readonly catalog: CatalogQueryService) {}

  async execute({ id }: { id: string }): Promise<ProviderDetailDto> {
    const provider = await this.catalog.getProvider(id);
    if (!provider) throw new NotFoundError("Provider");
    return provider;
  }
}
