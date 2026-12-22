import {
  Body,
  Controller,
  Get,
  Inject,
  Post,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import { loginSchema, registerSchema } from "@cultureverse/validation";
import type { Response } from "express";
import { parseWithZod } from "../common/zod";
import {
  type AuthenticatedRequest,
  OptionalAuthGuard,
  extractToken,
} from "./auth.guard";
import { AuthService, SESSION_COOKIE_NAME } from "./auth.service";

@Controller("v1/auth")
export class AuthController {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}

  @Post("register")
  async register(@Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    const input = parseWithZod(registerSchema, body);
    const result = await this.auth.register(input.email, input.password, input.displayName);
    this.setSessionCookie(res, result.token, result.expiresAt);
    return { user: result.user, token: result.token };
  }

  @Post("login")
  async login(@Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    const input = parseWithZod(loginSchema, body);
    const result = await this.auth.login(input.email, input.password);
    this.setSessionCookie(res, result.token, result.expiresAt);
    return { user: result.user, token: result.token };
  }

  @Post("logout")
  async logout(@Req() req: AuthenticatedRequest, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(extractToken(req));
    res.clearCookie(SESSION_COOKIE_NAME, { path: "/" });
    return { ok: true };
  }

  @Get("me")
  @UseGuards(OptionalAuthGuard)
  me(@Req() req: AuthenticatedRequest) {
    return { user: req.user ?? null };
  }

  private setSessionCookie(res: Response, token: string, expiresAt: Date) {
    res.cookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      expires: expiresAt,
    });
  }
}
