import {
  ConflictException,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import type { AuthUser } from "@cultureverse/types";
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from "../common/crypto";
import { loadApiConfig } from "../common/env";
import { PrismaService } from "../infra/prisma.service";

export const SESSION_COOKIE_NAME = "cv_session";

@Injectable()
export class AuthService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async register(email: string, password: string, displayName: string): Promise<{
    user: AuthUser;
    token: string;
    expiresAt: Date;
  }> {
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException("An account with that email already exists.");
    }

    const user = await this.prisma.user.create({
      data: {
        email,
        displayName,
        passwordHash: hashPassword(password),
        role: "USER",
      },
    });

    const session = await this.createSession(user.id);
    return {
      user: this.toAuthUser(user),
      ...session,
    };
  }

  async login(email: string, password: string): Promise<{
    user: AuthUser;
    token: string;
    expiresAt: Date;
  }> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !verifyPassword(password, user.passwordHash)) {
      throw new UnauthorizedException("Invalid email or password.");
    }
    const session = await this.createSession(user.id);
    return {
      user: this.toAuthUser(user),
      ...session,
    };
  }

  async logout(token: string | undefined): Promise<void> {
    if (!token) return;
    const config = loadApiConfig();
    const tokenHash = hashSessionToken(token, config.SESSION_SECRET);
    await this.prisma.session.deleteMany({ where: { tokenHash } });
  }

  async resolveUserByToken(token: string | undefined): Promise<AuthUser | null> {
    if (!token) return null;
    const config = loadApiConfig();
    const tokenHash = hashSessionToken(token, config.SESSION_SECRET);
    try {
      const session = await this.prisma.session.findUnique({
        where: { tokenHash },
        include: { user: true },
      });
      if (!session || session.expiresAt.getTime() <= Date.now()) {
        return null;
      }
      return this.toAuthUser(session.user);
    } catch {
      return null;
    }
  }

  private async createSession(userId: string) {
    const config = loadApiConfig();
    const token = generateSessionToken();
    const tokenHash = hashSessionToken(token, config.SESSION_SECRET);
    const expiresAt = new Date(Date.now() + config.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
    await this.prisma.session.create({
      data: { userId, tokenHash, expiresAt },
    });
    return { token, expiresAt };
  }

  private toAuthUser(user: {
    id: string;
    email: string;
    displayName: string;
    role: "USER" | "ADMIN";
    createdAt: Date;
  }): AuthUser {
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      createdAt: user.createdAt.toISOString(),
    };
  }
}
