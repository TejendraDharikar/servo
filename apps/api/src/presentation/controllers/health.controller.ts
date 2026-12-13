import type { Request, Response, NextFunction } from "express";
import type { CheckDatabaseHealthUseCase } from "../../application/use-cases/health/check-database-health.use-case.js";
import type { GetSystemHealthUseCase } from "../../application/use-cases/health/get-system-health.use-case.js";
import { sendSuccess, sendError } from "../responses/api-response.helper.js";

interface HealthControllerDependencies {
  checkDatabaseHealth: CheckDatabaseHealthUseCase;
  getSystemHealth?: GetSystemHealthUseCase;
}

export class HealthController {
  private readonly checkDatabaseHealthUseCase: CheckDatabaseHealthUseCase;
  private readonly getSystemHealthUseCase?: GetSystemHealthUseCase;

  constructor(dependencies: HealthControllerDependencies) {
    this.checkDatabaseHealthUseCase = dependencies.checkDatabaseHealth;
    this.getSystemHealthUseCase = dependencies.getSystemHealth;
  }

  getHealth = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (this.getSystemHealthUseCase) {
        const health = await this.getSystemHealthUseCase.execute();
        sendSuccess(res, {
          message: health.message,
          data: {
            status: health.status,
            uptime: health.uptime,
            timestamp: health.timestamp,
          },
        });
        return;
      }

      sendSuccess(res, {
        message: "Servo API is running",
      });
    } catch (error) {
      next(error);
    }
  };

  getDatabaseHealth = async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    try {
      await this.checkDatabaseHealthUseCase.execute();
      sendSuccess(res, {
        message: "Database connection is working",
      });
    } catch (error) {
      req.log.error({ err: error }, "Database health check failed");
      sendError(res, {
        statusCode: 500,
        message: "Database connection failed",
      });
    }
  };
}
