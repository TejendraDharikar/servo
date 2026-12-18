import { prisma, Prisma } from "@servo/database";
import type {
  CategoryAuditEntry,
  CategoryClash,
  CategoryRepository,
} from "../../application/ports/category-repository.port.js";
import { Category } from "../../domain/entities/category.entity.js";

type Tx = Prisma.TransactionClient;

/** Which unique column a P2002 error is about, if it's one of ours. */
function clash(error: unknown): CategoryClash | null {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") return null;
  const target = JSON.stringify(error.meta ?? {});
  if (target.includes("slug")) return "slug-taken";
  if (target.includes("name")) return "name-taken";
  return null;
}

const audit = (tx: Tx, categoryId: string | null, entry: CategoryAuditEntry) =>
  tx.adminAction.create({ data: { ...entry, categoryId } });

export class PrismaCategoryRepository implements CategoryRepository {
  async isOpen(id: string): Promise<boolean> {
    return (await prisma.category.count({ where: { id, isHidden: false } })) > 0;
  }

  async findById(id: string): Promise<Category | null> {
    const row = await prisma.category.findUnique({ where: { id } });
    return row ? new Category(row) : null;
  }

  async nextSortOrder(): Promise<number> {
    const { _max } = await prisma.category.aggregate({ _max: { sortOrder: true } });
    return (_max.sortOrder ?? -1) + 1;
  }

  async create(category: Category, entry: CategoryAuditEntry): Promise<"created" | CategoryClash> {
    try {
      await prisma.$transaction(async (tx) => {
        await tx.category.create({ data: category.toJSON() });
        await audit(tx, category.id, entry);
      });
      return "created";
    } catch (error) {
      const taken = clash(error);
      if (taken) return taken;
      throw error;
    }
  }

  async update(category: Category, entries: CategoryAuditEntry[]): Promise<"updated" | "missing" | CategoryClash> {
    const { id, ...data } = category.toJSON();
    try {
      return await prisma.$transaction(async (tx) => {
        const { count } = await tx.category.updateMany({ where: { id }, data });
        if (count === 0) return "missing";
        for (const entry of entries) await audit(tx, id, entry);
        return "updated";
      });
    } catch (error) {
      const taken = clash(error);
      if (taken) return taken;
      throw error;
    }
  }

  async delete(id: string, entry: CategoryAuditEntry): Promise<"deleted" | "missing" | "in-use"> {
    try {
      return await prisma.$transaction(async (tx) => {
        // Lock the row, so a service can't be added between the count and the delete.
        const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Category" WHERE id = ${id} FOR UPDATE`;
        if (locked.length === 0) return "missing";
        if ((await tx.service.count({ where: { categoryId: id } })) > 0) return "in-use";
        await tx.category.delete({ where: { id } });
        await audit(tx, id, entry);
        return "deleted";
      });
    } catch (error) {
      // A service added at the same moment: the foreign key refuses the delete.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") return "in-use";
      throw error;
    }
  }

  async reorder(ids: string[], entry: CategoryAuditEntry): Promise<"reordered" | "mismatch"> {
    return prisma.$transaction(async (tx) => {
      // Lock every category, so one created or deleted meanwhile can't be left out.
      const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Category" FOR UPDATE`;
      const existing = new Set(rows.map((r) => r.id));
      if (ids.length !== existing.size || new Set(ids).size !== ids.length || !ids.every((id) => existing.has(id))) {
        return "mismatch";
      }
      for (const [position, id] of ids.entries()) {
        await tx.category.update({ where: { id }, data: { sortOrder: position } });
      }
      await audit(tx, null, entry);
      return "reordered";
    });
  }
}
