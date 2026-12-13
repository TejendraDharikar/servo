import type { Request, Response, NextFunction, RequestHandler } from "express";
import type { AuthTokenPayload, TokenService } from "../../application/ports/token-service.port.js";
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
  cookieName: string;
}

/** Reads the token from the auth cookie (or a Bearer header) and rejects the request if it is missing or invalid. */
export function createRequireAuth({ tokenService, cookieName }: AuthMiddlewareOptions): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    const bearer = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
    const token: string | undefined = req.cookies?.[cookieName] ?? bearer;

    const payload = token ? tokenService.verify(token) : null;
    if (!payload) {
      next(new UnauthorizedError());
      return;
    }

    req.auth = payload;
    next();
  };
}

/** Like requireAuth, but lets signed-out visitors through (req.auth stays undefined). */
export function createOptionalAuth({ tokenService, cookieName }: AuthMiddlewareOptions): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    const bearer = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
    const token: string | undefined = req.cookies?.[cookieName] ?? bearer;
    const payload = token ? tokenService.verify(token) : null;
    if (payload) req.auth = payload;
    next();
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
