import type { ProviderDetailDto, UpdateProviderProfileRequest } from "@servo/contracts";
import type { UseCase } from "../../common/use-case.interface.js";
import type { CatalogQueryService } from "../../ports/catalog-query.port.js";
import type { ProviderRepository } from "../../ports/provider-repository.port.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";
import { requireProviderForUser } from "./require-provider.js";

export type UpdateMyProviderProfileInput = UpdateProviderProfileRequest & { userId: string };

export interface UpdateMyProviderProfileUseCase
  extends UseCase<UpdateMyProviderProfileInput, ProviderDetailDto> {}

export class UpdateMyProviderProfile implements UpdateMyProviderProfileUseCase {
  constructor(
    private readonly providers: ProviderRepository,
    private readonly catalog: CatalogQueryService,
  ) {}

  async execute({ userId, ...changes }: UpdateMyProviderProfileInput): Promise<ProviderDetailDto> {
    const provider = await requireProviderForUser(this.providers, userId);
    provider.updateProfile(changes);
    await this.providers.update(provider);

    const detail = await this.catalog.getProvider(provider.id, { includeInactive: true });
    if (!detail) throw new NotFoundError("Provider");
    return detail;
  }
}
