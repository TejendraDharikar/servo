import type { Request, Response, NextFunction } from "express";
import type {
  CountUnreadNotifications,
  ListNotifications,
  MarkNotificationsRead,
} from "../../application/use-cases/notifications/notifications.use-cases.js";
import { UnauthorizedError } from "../../domain/errors/unauthorized.error.js";
import { sendSuccess } from "../responses/api-response.helper.js";
import { listNotificationsQuerySchema, markNotificationsReadSchema } from "../validators/notification.validators.js";

interface NotificationControllerDependencies {
  listNotifications: ListNotifications;
  countUnreadNotifications: CountUnreadNotifications;
  markNotificationsRead: MarkNotificationsRead;
}

function userId(req: Request): string {
  if (!req.auth) throw new UnauthorizedError();
  return req.auth.sub;
}

type Handler = (req: Request, res: Response) => Promise<void>;
const handle =
  (fn: Handler) =>
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await fn(req, res);
    } catch (error) {
      next(error);
    }
  };

export class NotificationController {
  constructor(private readonly deps: NotificationControllerDependencies) {}

  list = handle(async (req, res) => {
    const { page, limit } = listNotificationsQuerySchema.parse(req.query);
    sendSuccess(res, { data: await this.deps.listNotifications.execute({ userId: userId(req), page, limit }) });
  });

  unreadCount = handle(async (req, res) => {
    sendSuccess(res, { data: await this.deps.countUnreadNotifications.execute({ userId: userId(req) }) });
  });

  markRead = handle(async (req, res) => {
    const body = markNotificationsReadSchema.parse(req.body);
    const which = "all" in body ? "all" : body.ids;
    sendSuccess(res, { data: await this.deps.markNotificationsRead.execute({ userId: userId(req), which }) });
  });
}
