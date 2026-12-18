import type { Request, Response, NextFunction, RequestHandler } from "express";
import type {
  GetAdminHost,
  GetAdminProvider,
  GetAdminRoom,
  GetAdminSummary,
  HostModerationAction,
  ListHosts,
  ListAdminProviders,
  ListReportedRooms,
  ModerateHost,
  ModerateProvider,
  ModerateRoom,
  ProviderModerationAction,
  RoomModerationAction,
} from "../../application/use-cases/admin/admin.use-cases.js";
import type {
  CreateCategory,
  DeleteCategory,
  ListAdminCategories,
  ReorderCategories,
  UpdateCategory,
} from "../../application/use-cases/admin/category.use-cases.js";
import { UnauthorizedError } from "../../domain/errors/unauthorized.error.js";
import { sendSuccess } from "../responses/api-response.helper.js";
import {
  createCategorySchema,
  hostListQuerySchema,
  reorderCategoriesSchema,
  updateCategorySchema,
  moderationNoteSchema,
  moderationReasonSchema,
  providerListQuerySchema,
  reportQueueQuerySchema,
} from "../validators/admin.validators.js";

export interface AdminControllerDependencies {
  getSummary: GetAdminSummary;
  listReportedRooms: ListReportedRooms;
  getRoom: GetAdminRoom;
  moderateRoom: ModerateRoom;
  listHosts: ListHosts;
  getHost: GetAdminHost;
  moderateHost: ModerateHost;
  listProviders: ListAdminProviders;
  getProvider: GetAdminProvider;
  moderateProvider: ModerateProvider;
  listCategories: ListAdminCategories;
  createCategory: CreateCategory;
  updateCategory: UpdateCategory;
  deleteCategory: DeleteCategory;
  reorderCategories: ReorderCategories;
}

function adminId(req: Request): string {
  if (!req.auth) throw new UnauthorizedError();
  return req.auth.sub;
}

const handle =
  (fn: (req: Request, res: Response) => Promise<void>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next);
  };

const ROOM_MESSAGES: Record<RoomModerationAction, string> = {
  suspend: "Room taken down. Its open reports are resolved and pending requests cancelled.",
  restore: "Room restored. It's visible again if its host has it switched on.",
  "dismiss-reports": "Reports dismissed.",
};

const HOST_MESSAGES: Record<HostModerationAction, string> = {
  verify: "Host verified.",
  unverify: "Verification removed.",
  suspend: "Hosting suspended. Their rooms are hidden and pending requests cancelled.",
  restore: "Hosting restored.",
};

const PROVIDER_MESSAGES: Record<ProviderModerationAction, string> = {
  verify: "Pro verified.",
  unverify: "Verification removed.",
};

export class AdminController {
  constructor(private readonly deps: AdminControllerDependencies) {}

  getSummary = handle(async (_req, res) => {
    sendSuccess(res, { data: await this.deps.getSummary.execute() });
  });

  listReportedRooms = handle(async (req, res) => {
    sendSuccess(res, { data: await this.deps.listReportedRooms.execute(reportQueueQuerySchema.parse(req.query)) });
  });

  getRoom = handle(async (req, res) => {
    sendSuccess(res, { data: await this.deps.getRoom.execute({ listingId: String(req.params.id) }) });
  });

  moderateRoom = (action: RoomModerationAction) =>
    handle(async (req, res) => {
      const base = { adminId: adminId(req), listingId: String(req.params.id) };
      const data =
        action === "suspend"
          ? await this.deps.moderateRoom.execute({ ...base, action, ...moderationReasonSchema.parse(req.body) })
          : await this.deps.moderateRoom.execute({ ...base, action, ...moderationNoteSchema.parse(req.body) });
      req.log.info({ adminAction: action, listingId: base.listingId }, "Admin moderated a room");
      sendSuccess(res, { message: ROOM_MESSAGES[action], data });
    });

  listHosts = handle(async (req, res) => {
    sendSuccess(res, { data: await this.deps.listHosts.execute(hostListQuerySchema.parse(req.query)) });
  });

  getHost = handle(async (req, res) => {
    sendSuccess(res, { data: await this.deps.getHost.execute({ hostId: String(req.params.id) }) });
  });

  moderateHost = (action: HostModerationAction) =>
    handle(async (req, res) => {
      const base = { adminId: adminId(req), hostId: String(req.params.id) };
      const data =
        action === "suspend"
          ? await this.deps.moderateHost.execute({ ...base, action, ...moderationReasonSchema.parse(req.body) })
          : await this.deps.moderateHost.execute({ ...base, action, ...moderationNoteSchema.parse(req.body) });
      req.log.info({ adminAction: action, hostId: base.hostId }, "Admin moderated a host");
      sendSuccess(res, { message: HOST_MESSAGES[action], data });
    });

  listProviders = handle(async (req, res) => {
    sendSuccess(res, { data: await this.deps.listProviders.execute(providerListQuerySchema.parse(req.query)) });
  });

  getProvider = handle(async (req, res) => {
    sendSuccess(res, { data: await this.deps.getProvider.execute({ providerId: String(req.params.id) }) });
  });

  moderateProvider = (action: ProviderModerationAction) =>
    handle(async (req, res) => {
      const providerId = String(req.params.id);
      const data = await this.deps.moderateProvider.execute({
        adminId: adminId(req),
        providerId,
        action,
        ...moderationNoteSchema.parse(req.body),
      });
      req.log.info({ adminAction: action, providerId }, "Admin moderated a provider");
      sendSuccess(res, { message: PROVIDER_MESSAGES[action], data });
    });

  listCategories = handle(async (_req, res) => {
    sendSuccess(res, { data: await this.deps.listCategories.execute() });
  });

  createCategory = handle(async (req, res) => {
    const input = createCategorySchema.parse(req.body);
    const data = await this.deps.createCategory.execute({ adminId: adminId(req), ...input });
    req.log.info({ adminAction: "create-category", categoryId: data.id }, "Admin created a category");
    sendSuccess(res, { statusCode: 201, message: "Category added.", data });
  });

  updateCategory = handle(async (req, res) => {
    const categoryId = String(req.params.id);
    const changes = updateCategorySchema.parse(req.body);
    const data = await this.deps.updateCategory.execute({ adminId: adminId(req), categoryId, ...changes });
    req.log.info({ adminAction: "update-category", categoryId }, "Admin changed a category");
    const message =
      changes.isHidden === true ? "Category hidden." : changes.isHidden === false ? "Category shown again." : "Category saved.";
    sendSuccess(res, { message, data });
  });

  deleteCategory = handle(async (req, res) => {
    const categoryId = String(req.params.id);
    await this.deps.deleteCategory.execute({ adminId: adminId(req), categoryId });
    req.log.info({ adminAction: "delete-category", categoryId }, "Admin deleted a category");
    sendSuccess(res, { message: "Category deleted.", data: { deleted: true } });
  });

  reorderCategories = handle(async (req, res) => {
    const { ids } = reorderCategoriesSchema.parse(req.body);
    const data = await this.deps.reorderCategories.execute({ adminId: adminId(req), ids });
    req.log.info({ adminAction: "reorder-categories" }, "Admin reordered categories");
    sendSuccess(res, { message: "Order saved.", data });
  });
}
