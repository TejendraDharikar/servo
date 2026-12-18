import type { Request, Response, NextFunction } from "express";
import type { GetMyProviderProfileUseCase } from "../../application/use-cases/providers/get-my-provider-profile.use-case.js";
import type { UpdateMyProviderProfileUseCase } from "../../application/use-cases/providers/update-my-provider-profile.use-case.js";
import type { CreateServiceUseCase } from "../../application/use-cases/services/create-service.use-case.js";
import type { UpdateServiceUseCase } from "../../application/use-cases/services/update-service.use-case.js";
import type { DeleteServiceUseCase } from "../../application/use-cases/services/delete-service.use-case.js";
import type {
  AddTimeOffUseCase,
  GetMyAvailabilityUseCase,
  RemoveTimeOffUseCase,
  SetWorkingHoursUseCase,
} from "../../application/use-cases/availability/availability.use-cases.js";
import { UnauthorizedError } from "../../domain/errors/unauthorized.error.js";
import {
  createServiceSchema,
  updateProviderProfileSchema,
  updateServiceSchema,
} from "../validators/catalog.validators.js";
import { addTimeOffSchema, setWorkingHoursSchema } from "../validators/availability.validators.js";
import { sendSuccess } from "../responses/api-response.helper.js";

interface ProviderWorkspaceControllerDependencies {
  getMyProviderProfile: GetMyProviderProfileUseCase;
  updateMyProviderProfile: UpdateMyProviderProfileUseCase;
  createService: CreateServiceUseCase;
  updateService: UpdateServiceUseCase;
  deleteService: DeleteServiceUseCase;
  getMyAvailability: GetMyAvailabilityUseCase;
  setWorkingHours: SetWorkingHoursUseCase;
  addTimeOff: AddTimeOffUseCase;
  removeTimeOff: RemoveTimeOffUseCase;
}

function currentUserId(req: Request): string {
  if (!req.auth) throw new UnauthorizedError();
  return req.auth.sub;
}

/** Endpoints a signed-in provider uses to manage their own profile, services and schedule. */
export class ProviderWorkspaceController {
  constructor(private readonly deps: ProviderWorkspaceControllerDependencies) {}

  getMyProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.deps.getMyProviderProfile.execute({ userId: currentUserId(req) });
      sendSuccess(res, { data });
    } catch (error) {
      next(error);
    }
  };

  updateMyProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const changes = updateProviderProfileSchema.parse(req.body);
      const data = await this.deps.updateMyProviderProfile.execute({ userId: currentUserId(req), ...changes });
      sendSuccess(res, { message: "Profile updated.", data });
    } catch (error) {
      next(error);
    }
  };

  createService = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = createServiceSchema.parse(req.body);
      const data = await this.deps.createService.execute({ userId: currentUserId(req), ...input });
      sendSuccess(res, { statusCode: 201, message: "Service created.", data });
    } catch (error) {
      next(error);
    }
  };

  updateService = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const changes = updateServiceSchema.parse(req.body);
      const data = await this.deps.updateService.execute({
        userId: currentUserId(req),
        serviceId: String(req.params.id),
        ...changes,
      });
      sendSuccess(res, { message: "Service updated.", data });
    } catch (error) {
      next(error);
    }
  };

  deleteService = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.deps.deleteService.execute({ userId: currentUserId(req), serviceId: String(req.params.id) });
      sendSuccess(res, { message: "Service deleted." });
    } catch (error) {
      next(error);
    }
  };

  getMyAvailability = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.deps.getMyAvailability.execute({ userId: currentUserId(req) });
      sendSuccess(res, { data });
    } catch (error) {
      next(error);
    }
  };

  setWorkingHours = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { hours } = setWorkingHoursSchema.parse(req.body);
      const data = await this.deps.setWorkingHours.execute({ userId: currentUserId(req), hours });
      sendSuccess(res, { message: "Working hours saved.", data });
    } catch (error) {
      next(error);
    }
  };

  addTimeOff = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = addTimeOffSchema.parse(req.body);
      const data = await this.deps.addTimeOff.execute({ userId: currentUserId(req), ...input });
      sendSuccess(res, { statusCode: 201, message: "Time off added.", data });
    } catch (error) {
      next(error);
    }
  };

  removeTimeOff = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.deps.removeTimeOff.execute({
        userId: currentUserId(req),
        timeOffId: String(req.params.id),
      });
      sendSuccess(res, { message: "Time off removed.", data });
    } catch (error) {
      next(error);
    }
  };
}
