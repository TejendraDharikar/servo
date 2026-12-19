import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import type { GetSaved, GetSavedIds, Save, Unsave } from "../../application/use-cases/saved/saved.use-cases.js";
import type { SavedKind } from "../../application/ports/saved-repository.port.js";
import { UnauthorizedError } from "../../domain/errors/unauthorized.error.js";
import { sendSuccess } from "../responses/api-response.helper.js";

interface SavedControllerDependencies {
  getSaved: GetSaved;
  getSavedIds: GetSavedIds;
  save: Save;
  unsave: Unsave;
}

const targetSchema = z.object({ id: z.string().trim().min(1).max(100) });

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

export class SavedController {
  constructor(private readonly deps: SavedControllerDependencies) {}

  list = handle(async (req, res) => {
    sendSuccess(res, { data: await this.deps.getSaved.execute({ userId: userId(req) }) });
  });

  ids = handle(async (req, res) => {
    sendSuccess(res, { data: await this.deps.getSavedIds.execute({ userId: userId(req) }) });
  });

  save = (kind: SavedKind) =>
    handle(async (req, res) => {
      const { id } = targetSchema.parse(req.params);
      const data = await this.deps.save.execute({ userId: userId(req), kind, id });
      sendSuccess(res, { message: "Saved.", data });
    });

  unsave = (kind: SavedKind) =>
    handle(async (req, res) => {
      const { id } = targetSchema.parse(req.params);
      const data = await this.deps.unsave.execute({ userId: userId(req), kind, id });
      sendSuccess(res, { message: "Removed from saved.", data });
    });
}
