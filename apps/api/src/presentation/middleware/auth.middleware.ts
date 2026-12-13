import type { Request, Response, NextFunction, RequestHandler } from "express";
import type { AuthTokenPayload, TokenService } from "../../application/ports/token-service.port.js";
import type { SessionStore } from "../../application/ports/session-store.port.js";
import type { UserRole } from "../../domain/enums/user-role.enum.js";
import { UnauthorizedError } from "../../domain/errors/unauthorized.error.js";
import { ForbiddenError } from "../../domain/errors/forbidden.error.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthTokenPayload;
    }
  }
}

export interface AuthMiddlewareOptions {
  tokenService: TokenService;
  sessions: SessionStore;
  cookieName: string;
}

const ENDED = "Your session has ended. Please sign in again.";

/**
 * The token's signature proves who issued it; the account proves it still stands. A token is
 * refused once the account is deleted or its session version has moved on (password changed),
 * and the role always comes from the account, so a role change applies straight away.
 */
async function authenticate(req: Request, { tokenService, sessions, cookieName }: AuthMiddlewareOptions) {
  const header = req.headers.authorization;
  const bearer = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
  const token: string | undefined = req.cookies?.[cookieName] ?? bearer;
  if (!token) return { payload: null, ended: false };

  const payload = tokenService.verify(token);
  if (!payload) return { payload: null, ended: false };

  const session = await sessions.find(payload.sub);
  if (!session || session.deletedAt || session.sessionVersion !== payload.ver) return { payload: null, ended: true };
  return { payload: { ...payload, role: session.role }, ended: false };
}

/** Reads the token from the auth cookie (or a Bearer header) and rejects the request if it is missing or invalid. */
export function createRequireAuth(options: AuthMiddlewareOptions): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    authenticate(req, options)
      .then(({ payload, ended }) => {
        if (!payload) {
          next(new UnauthorizedError(ended ? ENDED : undefined));
          return;
        }
        req.auth = payload;
        next();
      })
      .catch(next);
  };
}

/** Like requireAuth, but lets signed-out visitors through (req.auth stays undefined). */
export function createOptionalAuth(options: AuthMiddlewareOptions): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    authenticate(req, options)
      .then(({ payload }) => {
        if (payload) req.auth = payload;
        next();
      })
      .catch(next);
  };
}

/** Must run after requireAuth. */
export function requireRole(...roles: UserRole[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth || !roles.includes(req.auth.role)) {
      next(new ForbiddenError());
      return;
    }
    next();
  };
}
