import type { GetHighlightsUseCase } from "../../application/use-cases/catalog/get-highlights.use-case.js";
import type { GetSitemap } from "../../application/use-cases/catalog/get-sitemap.use-case.js";
import type { Request, Response, NextFunction } from "express";
import type { ListCategoriesUseCase } from "../../application/use-cases/catalog/list-categories.use-case.js";
import type { ListServicesUseCase } from "../../application/use-cases/catalog/list-services.use-case.js";
import type { GetServiceUseCase } from "../../application/use-cases/catalog/get-service.use-case.js";
import type { ListProvidersUseCase } from "../../application/use-cases/catalog/list-providers.use-case.js";
import type { GetProviderUseCase } from "../../application/use-cases/catalog/get-provider.use-case.js";
import type { ListProviderReviewsUseCase } from "../../application/use-cases/reviews/list-provider-reviews.use-case.js";
import type { GetServiceAvailabilityUseCase } from "../../application/use-cases/availability/availability.use-cases.js";
import { serviceAvailabilityQuerySchema } from "../validators/availability.validators.js";
import {
  listProviderReviewsQuerySchema,
  listProvidersQuerySchema,
  listServicesQuerySchema,
} from "../validators/catalog.validators.js";
import { sendSuccess } from "../responses/api-response.helper.js";

interface CatalogControllerDependencies {
  listCategories: ListCategoriesUseCase;
  listServices: ListServicesUseCase;
  getService: GetServiceUseCase;
  listProviders: ListProvidersUseCase;
  getProvider: GetProviderUseCase;
  listProviderReviews: ListProviderReviewsUseCase;
  getHighlights: GetHighlightsUseCase;
  getSitemap: GetSitemap;
  getServiceAvailability: GetServiceAvailabilityUseCase;
}

/** Public, read-only endpoints for browsing categories, services and providers. */
export class CatalogController {
  constructor(private readonly deps: CatalogControllerDependencies) {}

  listCategories = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      sendSuccess(res, { data: await this.deps.listCategories.execute() });
    } catch (error) {
      next(error);
    }
  };

  listServices = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const filters = listServicesQuerySchema.parse(req.query);
      sendSuccess(res, { data: await this.deps.listServices.execute(filters) });
    } catch (error) {
      next(error);
    }
  };

  getService = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      sendSuccess(res, { data: await this.deps.getService.execute({ id: String(req.params.id) }) });
    } catch (error) {
      next(error);
    }
  };

  /** Start times a customer can book on one day, for this service's length. */
  getServiceAvailability = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { date } = serviceAvailabilityQuerySchema.parse(req.query);
      res.setHeader("Cache-Control", "no-store");
      sendSuccess(res, {
        data: await this.deps.getServiceAvailability.execute({ serviceId: String(req.params.id), date }),
      });
    } catch (error) {
      next(error);
    }
  };

  listProviders = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const filters = listProvidersQuerySchema.parse(req.query);
      sendSuccess(res, { data: await this.deps.listProviders.execute(filters) });
    } catch (error) {
      next(error);
    }
  };

  getProvider = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      sendSuccess(res, { data: await this.deps.getProvider.execute({ id: String(req.params.id) }) });
    } catch (error) {
      next(error);
    }
  };

  getSitemap = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      sendSuccess(res, { data: await this.deps.getSitemap.execute() });
    } catch (error) {
      next(error);
    }
  };

  getHighlights = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      sendSuccess(res, { data: await this.deps.getHighlights.execute() });
    } catch (error) {
      next(error);
    }
  };

  listProviderReviews = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = listProviderReviewsQuerySchema.parse(req.query);
      const data = await this.deps.listProviderReviews.execute({ providerId: String(req.params.id), ...page });
      sendSuccess(res, { data });
    } catch (error) {
      next(error);
    }
  };
}
