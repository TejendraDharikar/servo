import type { Request, Response, NextFunction } from "express";
import type { GetMessages, GetUnreadMessages, SendMessage } from "../../application/use-cases/messages/messages.use-cases.js";
import type { ThreadRef } from "../../application/ports/message-repository.port.js";
import { UnauthorizedError } from "../../domain/errors/unauthorized.error.js";
import { sendSuccess } from "../responses/api-response.helper.js";
import { sendMessageSchema } from "../validators/message.validators.js";

interface MessageControllerDependencies {
  getMessages: GetMessages;
  sendMessage: SendMessage;
  getUnreadMessages: GetUnreadMessages;
}

function userId(req: Request): string {
  if (!req.auth) throw new UnauthorizedError();
  return req.auth.sub;
}

const thread = (kind: ThreadRef["kind"], req: Request): ThreadRef => ({ kind, id: String(req.params.id) });

export class MessageController {
  constructor(private readonly deps: MessageControllerDependencies) {}

  private list(kind: ThreadRef["kind"]) {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        sendSuccess(res, { data: await this.deps.getMessages.execute({ userId: userId(req), thread: thread(kind, req) }) });
      } catch (error) {
        next(error);
      }
    };
  }

  private send(kind: ThreadRef["kind"]) {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        const { body } = sendMessageSchema.parse(req.body);
        const data = await this.deps.sendMessage.execute({ userId: userId(req), thread: thread(kind, req), body });
        sendSuccess(res, { statusCode: 201, message: "Message sent.", data });
      } catch (error) {
        next(error);
      }
    };
  }

  listBookingMessages = this.list("booking");
  sendBookingMessage = this.send("booking");
  listStayMessages = this.list("stay");
  sendStayMessage = this.send("stay");

  unread = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      sendSuccess(res, { data: await this.deps.getUnreadMessages.execute({ userId: userId(req) }) });
    } catch (error) {
      next(error);
    }
  };
}
