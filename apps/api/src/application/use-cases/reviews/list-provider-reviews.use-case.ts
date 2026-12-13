import type { Paginated, ProviderReviewDto } from "@servo/contracts";
import type { UseCase } from "../../common/use-case.interface.js";
import type { CatalogQueryService } from "../../ports/catalog-query.port.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";

export interface ListProviderReviewsInput {
  providerId: string;
  page: number;
  limit: number;
}

export interface ListProviderReviewsUseCase
  extends UseCase<ListProviderReviewsInput, Paginated<ProviderReviewDto>> {}

export class ListProviderReviews implements ListProviderReviewsUseCase {
  constructor(private readonly catalog: CatalogQueryService) {}

  async execute({ providerId, page, limit }: ListProviderReviewsInput): Promise<Paginated<ProviderReviewDto>> {
    const reviews = await this.catalog.listProviderReviews(providerId, { page, limit });
    if (!reviews) throw new NotFoundError("Provider");
    return reviews;
  }
}
