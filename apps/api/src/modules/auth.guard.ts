import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import type { AuthUser } from "@cultureverse/types";
import type { Request } from "express";
import { AuthService, SESSION_COOKIE_NAME } from "./auth.service";

export type AuthenticatedRequest = Request & { user?: AuthUser | null; sessionToken?: string };

export function extractToken(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token.length > 0) return token;
  }
  const cookies = req.cookies as Record<string, string | undefined> | undefined;
  return cookies?.[SESSION_COOKIE_NAME];
}

@Injectable()
export class OptionalAuthGuard implements CanActivate {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractToken(req);
    req.sessionToken = token;
    req.user = await this.auth.resolveUserByToken(token);
    return true;
  }
}

@Injectable()
export class RequireAuthGuard implements CanActivate {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractToken(req);
    req.sessionToken = token;
    const user = await this.auth.resolveUserByToken(token);
    if (!user) {
      throw new UnauthorizedException("Sign in required.");
    }
    req.user = user;
    return true;
  }
}
