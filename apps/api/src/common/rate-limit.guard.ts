import {
  type CanActivate,
  type ExecutionContext,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { loadApiConfig } from "./env";
import { RedisService } from "../infra/redis.service";

interface Bucket {
  count: number;
  resetAt: number;
}

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly localBuckets = new Map<string, Bucket>();

  constructor(@Inject(RedisService) private readonly redis: RedisService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    const res = context.switchToHttp().getResponse<Response>();

    // Never throttle health checks
    if (req.path === "/health") {
      return true;
    }

    const config = loadApiConfig();
    const clientIp = (req.ip || req.socket.remoteAddress || "unknown").slice(0, 64);
    const windowMs = config.RATE_LIMIT_WINDOW_MS;
    const maxRequests = config.RATE_LIMIT_MAX_REQUESTS;
    const key = `cv:rl:${clientIp}:${Math.floor(Date.now() / windowMs)}`;

    const redisCount = await this.redis.incrWithExpiry(key, Math.ceil(windowMs / 1000));
    let count = redisCount;

    if (count === null) {
      const now = Date.now();
      const existing = this.localBuckets.get(clientIp);
      if (!existing || existing.resetAt <= now) {
        this.localBuckets.set(clientIp, { count: 1, resetAt: now + windowMs });
        count = 1;
      } else {
        existing.count += 1;
        count = existing.count;
      }
      if (this.localBuckets.size > 5000) {
        this.localBuckets.clear();
      }
    }

    const remaining = Math.max(0, maxRequests - count);
    res.setHeader("x-ratelimit-limit", String(maxRequests));
    res.setHeader("x-ratelimit-remaining", String(remaining));

    if (count > maxRequests) {
      throw new HttpException("Rate limit exceeded. Please try again shortly.", HttpStatus.TOO_MANY_REQUESTS);
    }

    return true;
  }
}
