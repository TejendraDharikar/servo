import type { Category } from "../../domain/entities/category.entity.js";

export type CategoryAuditType =
  | "CREATE_CATEGORY"
  | "UPDATE_CATEGORY"
  | "HIDE_CATEGORY"
  | "SHOW_CATEGORY"
  | "DELETE_CATEGORY"
  | "REORDER_CATEGORIES";

/** One line in the admin audit trail, saved in the same transaction as the change. */
export interface CategoryAuditEntry {
  adminId: string;
  type: CategoryAuditType;
  note: string | null;
}

/** Why a category couldn't be saved: another category already uses that name or link. */
export type CategoryClash = "name-taken" | "slug-taken";

export interface CategoryRepository {
  /** Whether services may be put in this category: it exists and isn't hidden. */
  isOpen(id: string): Promise<boolean>;
  findById(id: string): Promise<Category | null>;
  /** Where a new category goes: after all the others. */
  nextSortOrder(): Promise<number>;

  create(category: Category, audit: CategoryAuditEntry): Promise<"created" | CategoryClash>;
  /** Saves every field. "missing" if it was deleted meanwhile. */
  update(category: Category, audit: CategoryAuditEntry[]): Promise<"updated" | "missing" | CategoryClash>;
  /** Refuses while any service, paused ones included, is still in it. */
  delete(id: string, audit: CategoryAuditEntry): Promise<"deleted" | "missing" | "in-use">;
  /** `ids` must be every category, each once; otherwise nothing changes ("mismatch"). */
  reorder(ids: string[], audit: CategoryAuditEntry): Promise<"reordered" | "mismatch">;
}
