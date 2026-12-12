import type { CategoryDto } from "@servo/contracts";
import type { UseCase } from "../../common/use-case.interface.js";
import type { CatalogQueryService } from "../../ports/catalog-query.port.js";

export interface ListCategoriesUseCase extends UseCase<void, CategoryDto[]> {}

export class ListCategories implements ListCategoriesUseCase {
  constructor(private readonly catalog: CatalogQueryService) {}

  execute(): Promise<CategoryDto[]> {
    return this.catalog.listCategories();
  }
}
