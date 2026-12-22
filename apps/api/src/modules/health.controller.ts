import { Controller, Get, Inject } from "@nestjs/common";
import { MetricsService } from "../common/metrics.service";
import { PrismaService } from "../infra/prisma.service";
import { RedisService } from "../infra/redis.service";

@Controller()
export class HealthController {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(RedisService) private readonly redis: RedisService,
    @Inject(MetricsService) private readonly metrics: MetricsService,
  ) {}

  @Get("health")
  async health() {
    const [dbUp, redisUp] = await Promise.all([this.prisma.ping(), this.redis.ping()]);
    return {
      status: dbUp ? "ok" : "degraded",
      services: {
        postgres: dbUp ? "up" : "down",
        redis: redisUp ? "up" : "down",
      },
      timestamp: new Date().toISOString(),
    };
  }

  @Get("metrics")
  async metricsSnapshot() {
    let ingestionFailures = 0;
    let entityCount = 0;
    let relationshipCount = 0;
    try {
      [ingestionFailures, entityCount, relationshipCount] = await Promise.all([
        this.prisma.ingestionJob.count({ where: { status: "FAILED" } }),
        this.prisma.entity.count(),
        this.prisma.relationship.count(),
      ]);
    } catch {
      // Return live runtime metrics even if DB is temporarily unavailable
    }
    return {
      ...this.metrics.snapshot(),
      catalog: {
        entities: entityCount,
        relationships: relationshipCount,
      },
      ingestion: {
        failedJobs: ingestionFailures,
      },
    };
  }
}
