import type { DatabaseHealthChecker } from "../../ports/database-health-checker.js";
import type { UseCase } from "../../common/use-case.interface.js";

export interface CheckDatabaseHealthUseCase extends UseCase<void, void> {}

export class CheckDatabaseHealth implements CheckDatabaseHealthUseCase {
  constructor(private readonly databaseHealthChecker: DatabaseHealthChecker) {}

  execute(): Promise<void> {
    return this.databaseHealthChecker.checkConnection();
  }
}
