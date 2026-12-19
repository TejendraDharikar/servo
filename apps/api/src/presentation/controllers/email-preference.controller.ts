import type { Request, Response, NextFunction } from "express";
import type {
  GetEmailPreferences,
  ReadUnsubscribeLink,
  Unsubscribe,
  UpdateEmailPreferences,
} from "../../application/use-cases/account/email-preferences.use-cases.js";
import { UnauthorizedError } from "../../domain/errors/unauthorized.error.js";
import { sendSuccess } from "../responses/api-response.helper.js";
import {
  unsubscribeBodySchema,
  unsubscribeQuerySchema,
  updateEmailPreferencesSchema,
} from "../validators/email-preference.validators.js";

interface EmailPreferenceControllerDependencies {
  getEmailPreferences: GetEmailPreferences;
  updateEmailPreferences: UpdateEmailPreferences;
  readUnsubscribeLink: ReadUnsubscribeLink;
  unsubscribe: Unsubscribe;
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

export class EmailPreferenceController {
  constructor(private readonly deps: EmailPreferenceControllerDependencies) {}

  get = handle(async (req, res) => {
    sendSuccess(res, { data: await this.deps.getEmailPreferences.execute({ userId: userId(req) }) });
  });

  update = handle(async (req, res) => {
    const changes = updateEmailPreferencesSchema.parse(req.body);
    const data = await this.deps.updateEmailPreferences.execute({ userId: userId(req), changes });
    sendSuccess(res, { message: "Email settings saved.", data });
  });

  readLink = handle(async (req, res) => {
    const { token } = unsubscribeQuerySchema.parse(req.query);
    sendSuccess(res, { data: await this.deps.readUnsubscribeLink.execute({ token }) });
  });

  unsubscribe = handle(async (req, res) => {
    const { token } = unsubscribeQuerySchema.parse(req.query);
    const { subscribed } = unsubscribeBodySchema.parse(req.body ?? {});
    const data = await this.deps.unsubscribe.execute({ token, subscribed });
    sendSuccess(res, { message: data.subscribed ? "You're subscribed again." : "You're unsubscribed.", data });
  });
}
