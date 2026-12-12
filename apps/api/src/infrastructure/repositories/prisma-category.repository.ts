import { prisma } from "@servo/database";
import type { CategoryRepository } from "../../application/ports/category-repository.port.js";

export class PrismaCategoryRepository implements CategoryRepository {
  async exists(id: string): Promise<boolean> {
    const count = await prisma.category.count({ where: { id } });
    return count > 0;
  }
}
