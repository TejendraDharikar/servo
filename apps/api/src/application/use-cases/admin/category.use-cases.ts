import { randomUUID } from "node:crypto";
import type { AdminCategoriesDto, AdminCategoryDto } from "@servo/contracts";
import type { AdminQueryService } from "../../ports/admin.port.js";
import type {
  CategoryAuditEntry,
  CategoryClash,
  CategoryRepository,
} from "../../ports/category-repository.port.js";
import { Category, type CategoryFields } from "../../../domain/entities/category.entity.js";
import { ConflictError } from "../../../domain/errors/conflict.error.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";

function clashError(clash: CategoryClash, category: Category): ConflictError {
  return clash === "name-taken"
    ? new ConflictError(`There's already a category called "${category.name}".`)
    : new ConflictError(`Another category already uses the link name "${category.slug}".`);
}

/** Everything the category use cases need; they share it. */
export class CategoryAdmin {
  constructor(
    readonly categories: CategoryRepository,
    readonly queries: AdminQueryService,
  ) {}

  async view(id: string): Promise<AdminCategoryDto> {
    const dto = await this.queries.getCategory(id);
    if (!dto) throw new NotFoundError("Category");
    return dto;
  }
}

export class ListAdminCategories {
  constructor(private readonly deps: CategoryAdmin) {}

  execute(): Promise<AdminCategoriesDto> {
    return this.deps.queries.listCategories();
  }
}

export class CreateCategory {
  constructor(private readonly deps: CategoryAdmin) {}

  async execute({ adminId, ...fields }: CategoryFields & { adminId: string; name: string }): Promise<AdminCategoryDto> {
    const category = Category.create(randomUUID(), fields, await this.deps.categories.nextSortOrder());
    const result = await this.deps.categories.create(category, {
      adminId,
      type: "CREATE_CATEGORY",
      note: `"${category.name}"`,
    });
    if (result !== "created") throw clashError(result, category);
    return this.deps.view(category.id);
  }
}

export interface UpdateCategoryInput extends CategoryFields {
  adminId: string;
  categoryId: string;
  isHidden?: boolean;
}

/** Changes a category's details and/or hides or shows it. An unchanged save records nothing. */
export class UpdateCategory {
  constructor(private readonly deps: CategoryAdmin) {}

  async execute({ adminId, categoryId, isHidden, ...fields }: UpdateCategoryInput): Promise<AdminCategoryDto> {
    const category = await this.deps.categories.findById(categoryId);
    if (!category) throw new NotFoundError("Category");

    const before = category.name;
    const changes = category.update(fields);
    const audit: CategoryAuditEntry[] = [];
    if (changes.length > 0) {
      audit.push({ adminId, type: "UPDATE_CATEGORY", note: `"${before}": ${changes.join("; ")}` });
    }
    if (isHidden !== undefined && category.setHidden(isHidden)) {
      audit.push({ adminId, type: isHidden ? "HIDE_CATEGORY" : "SHOW_CATEGORY", note: `"${category.name}"` });
    }

    if (audit.length > 0) {
      const result = await this.deps.categories.update(category, audit);
      if (result === "missing") throw new NotFoundError("Category");
      if (result !== "updated") throw clashError(result, category);
    }
    return this.deps.view(categoryId);
  }
}

export class DeleteCategory {
  constructor(private readonly deps: CategoryAdmin) {}

  async execute({ adminId, categoryId }: { adminId: string; categoryId: string }): Promise<void> {
    const category = await this.deps.categories.findById(categoryId);
    if (!category) throw new NotFoundError("Category");
    const result = await this.deps.categories.delete(categoryId, {
      adminId,
      type: "DELETE_CATEGORY",
      note: `"${category.name}"`,
    });
    if (result === "missing") throw new NotFoundError("Category");
    if (result === "in-use") {
      throw new ConflictError(
        "Services are still in this category, so it can't be deleted. Hide it instead: no new services can join, and the ones in it keep working.",
      );
    }
  }
}

export class ReorderCategories {
  constructor(private readonly deps: CategoryAdmin) {}

  async execute({ adminId, ids }: { adminId: string; ids: string[] }): Promise<AdminCategoriesDto> {
    const current = await this.deps.queries.listCategories();
    const names = new Map(current.categories.map((c) => [c.id, c.name]));
    const result = await this.deps.categories.reorder(ids, {
      adminId,
      type: "REORDER_CATEGORIES",
      note: ids.map((id) => names.get(id) ?? "?").join(", "),
    });
    if (result === "mismatch") {
      throw new ConflictError("The categories changed while you were sorting them. Reload the page and try again.");
    }
    return this.deps.queries.listCategories();
  }
}
