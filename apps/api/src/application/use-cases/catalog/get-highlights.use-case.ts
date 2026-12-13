import type { HighlightsDto } from "@servo/contracts";
import type { UseCase } from "../../common/use-case.interface.js";
import type { CatalogQueryService } from "../../ports/catalog-query.port.js";

export interface GetHighlightsUseCase extends UseCase<void, HighlightsDto> {}

const REVIEWS_SHOWN = 3;

export class GetHighlights implements GetHighlightsUseCase {
  constructor(private readonly catalog: CatalogQueryService) {}

  execute(): Promise<HighlightsDto> {
    return this.catalog.getHighlights(REVIEWS_SHOWN);
  }
}
