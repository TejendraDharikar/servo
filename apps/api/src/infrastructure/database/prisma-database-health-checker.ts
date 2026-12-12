import { prisma } from "@servo/database";

import type { DatabaseHealthChecker } from "../../application/ports/database-health-checker.js";

export class PrismaDatabaseHealthChecker implements DatabaseHealthChecker {
  async checkConnection(): Promise<void> {
    await prisma.$queryRaw`SELECT 1`;
  }
}
