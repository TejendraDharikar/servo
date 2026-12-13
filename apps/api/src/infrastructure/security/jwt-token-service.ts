import jwt, { type SignOptions } from "jsonwebtoken";
import type { AuthTokenPayload, TokenService } from "../../application/ports/token-service.port.js";
import { UserRole } from "../../domain/enums/user-role.enum.js";

const ROLES = new Set<string>(Object.values(UserRole));

export class JwtTokenService implements TokenService {
  constructor(
    private readonly secret: string,
    private readonly expiresIn: SignOptions["expiresIn"],
  ) {}

  sign(payload: AuthTokenPayload): string {
    return jwt.sign({ role: payload.role, ver: payload.ver }, this.secret, {
      subject: payload.sub,
      expiresIn: this.expiresIn,
      algorithm: "HS256",
    });
  }

  verify(token: string): AuthTokenPayload | null {
    try {
      const decoded = jwt.verify(token, this.secret, { algorithms: ["HS256"] });
      if (typeof decoded === "string" || !decoded.sub || !ROLES.has(decoded.role)) {
        return null;
      }
      const ver = Number.isInteger(decoded.ver) ? (decoded.ver as number) : 0;
      return { sub: decoded.sub, role: decoded.role as UserRole, ver };
    } catch {
      return null;
    }
  }
}
