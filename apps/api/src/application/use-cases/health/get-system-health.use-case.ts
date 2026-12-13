import type { UseCase } from "../../common/use-case.interface.js";

export interface SystemHealthOutput {
  status: "ok";
  message: string;
  uptime: number;
  timestamp: string;
}

export interface GetSystemHealthUseCase extends UseCase<void, SystemHealthOutput> {}

export class GetSystemHealth implements GetSystemHealthUseCase {
  async execute(): Promise<SystemHealthOutput> {
    return {
      status: "ok",
      message: "Servo API is running",
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    };
  }
}
