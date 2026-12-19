import type { Request, Response, NextFunction, CookieOptions } from "express";
import type { RegisterUserUseCase } from "../../application/use-cases/auth/register-user.use-case.js";
import type { LoginUserUseCase } from "../../application/use-cases/auth/login-user.use-case.js";
import type { GetCurrentUserUseCase } from "../../application/use-cases/auth/get-current-user.use-case.js";
import { UnauthorizedError } from "../../domain/errors/unauthorized.error.js";
import type { ChangePassword, DeleteAccount, UpdateAccount } from "../../application/use-cases/account/account.use-cases.js";
import type { RequestPasswordReset, ResetPassword } from "../../application/use-cases/auth/password-reset.use-cases.js";
import type { ConfirmEmail, ResendEmailConfirmation } from "../../application/use-cases/auth/email-verification.use-cases.js";
import {
  changePasswordSchema,
  confirmEmailSchema,
  deleteAccountSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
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
  requestPasswordReset: RequestPasswordReset;
  resetPassword: ResetPassword;
  confirmEmail: ConfirmEmail;
  resendEmailConfirmation: ResendEmailConfirmation;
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

  /** Same answer whether or not the email has an account, so it can't be used to find out. */
  forgotPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.deps.requestPasswordReset.execute(forgotPasswordSchema.parse(req.body));
      sendSuccess(res, {
        statusCode: 202,
        message: "If an account uses that email, we've sent it a link to choose a new password.",
      });
    } catch (error) {
      next(error);
    }
  };

  /** Every device is signed out; this one is signed in with the new password. */
  resetPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { user, token } = await this.deps.resetPassword.execute(resetPasswordSchema.parse(req.body));
      res.cookie(this.deps.cookieName, token, { ...this.cookieOptions, maxAge: this.deps.cookieMaxAgeMs });
      req.log.info({ userId: user.id }, "Password reset");
      sendSuccess(res, { message: "Password changed. You're signed in, and other devices are signed out.", data: { user } });
    } catch (error) {
      next(error);
    }
  };

  confirmEmail = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { email } = await this.deps.confirmEmail.execute(confirmEmailSchema.parse(req.body));
      sendSuccess(res, { message: `Thanks! ${email} is confirmed.`, data: { email } });
    } catch (error) {
      next(error);
    }
  };

  resendEmailConfirmation = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.auth) throw new UnauthorizedError();
      const { email } = await this.deps.resendEmailConfirmation.execute({ userId: req.auth.sub });
      sendSuccess(res, { statusCode: 202, message: `We've sent a new link to ${email}.`, data: { email } });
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
