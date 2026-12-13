import type { Request, Response, NextFunction, CookieOptions } from "express";
import type { RegisterUserUseCase } from "../../application/use-cases/auth/register-user.use-case.js";
import type { LoginUserUseCase } from "../../application/use-cases/auth/login-user.use-case.js";
import type { GetCurrentUserUseCase } from "../../application/use-cases/auth/get-current-user.use-case.js";
import { UnauthorizedError } from "../../domain/errors/unauthorized.error.js";
import type { ChangePassword, DeleteAccount, UpdateAccount } from "../../application/use-cases/account/account.use-cases.js";
import {
  changePasswordSchema,
  deleteAccountSchema,
  loginSchema,
  registerSchema,
  updateAccountSchema,
} from "../validators/auth.validators.js";
import { sendSuccess } from "../responses/api-response.helper.js";

interface AuthControllerDependencies {
  registerUser: RegisterUserUseCase;
  loginUser: LoginUserUseCase;
  getCurrentUser: GetCurrentUserUseCase;
  updateAccount: UpdateAccount;
  changePassword: ChangePassword;
  deleteAccount: DeleteAccount;
  cookieName: string;
  cookieMaxAgeMs: number;
  secureCookies: boolean;
}

export class AuthController {
  constructor(private readonly deps: AuthControllerDependencies) {}

  private get cookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.deps.secureCookies,
      sameSite: "lax",
      path: "/",
    };
  }

  register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = registerSchema.parse(req.body);
      const { user, token } = await this.deps.registerUser.execute(input);
      res.cookie(this.deps.cookieName, token, { ...this.cookieOptions, maxAge: this.deps.cookieMaxAgeMs });
      sendSuccess(res, { statusCode: 201, message: "Account created.", data: { user } });
    } catch (error) {
      next(error);
    }
  };

  login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = loginSchema.parse(req.body);
      const { user, token } = await this.deps.loginUser.execute(input);
      res.cookie(this.deps.cookieName, token, { ...this.cookieOptions, maxAge: this.deps.cookieMaxAgeMs });
      sendSuccess(res, { message: "Signed in.", data: { user } });
    } catch (error) {
      next(error);
    }
  };

  logout = (_req: Request, res: Response): void => {
    res.clearCookie(this.deps.cookieName, this.cookieOptions);
    sendSuccess(res, { message: "Signed out." });
  };

  me = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.auth) throw new UnauthorizedError();
      const user = await this.deps.getCurrentUser.execute({ userId: req.auth.sub });
      sendSuccess(res, { data: { user } });
    } catch (error) {
      next(error);
    }
  };

  updateMe = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.auth) throw new UnauthorizedError();
      const user = await this.deps.updateAccount.execute({ userId: req.auth.sub, ...updateAccountSchema.parse(req.body) });
      sendSuccess(res, { message: "Account updated.", data: { user } });
    } catch (error) {
      next(error);
    }
  };

  /** Every other device is signed out; this one gets a new cookie. */
  changePassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.auth) throw new UnauthorizedError();
      const input = changePasswordSchema.parse(req.body);
      const { user, token } = await this.deps.changePassword.execute({ userId: req.auth.sub, ...input });
      res.cookie(this.deps.cookieName, token, { ...this.cookieOptions, maxAge: this.deps.cookieMaxAgeMs });
      req.log.info({ userId: req.auth.sub }, "Password changed");
      sendSuccess(res, { message: "Password changed. Other devices are signed out.", data: { user } });
    } catch (error) {
      next(error);
    }
  };

  deleteMe = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.auth) throw new UnauthorizedError();
      await this.deps.deleteAccount.execute({ userId: req.auth.sub, ...deleteAccountSchema.parse(req.body) });
      res.clearCookie(this.deps.cookieName, this.cookieOptions);
      req.log.info({ userId: req.auth.sub }, "Account deleted");
      sendSuccess(res, { message: "Your account is deleted." });
    } catch (error) {
      next(error);
    }
  };
}
