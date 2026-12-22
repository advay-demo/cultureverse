import { Global, Module } from "@nestjs/common";
import { MetricsService } from "../common/metrics.service";
import { PrismaService } from "./prisma.service";
import { RedisService } from "./redis.service";

@Global()
@Module({
  providers: [PrismaService, RedisService, MetricsService],
  exports: [PrismaService, RedisService, MetricsService],
})
export class InfraModule {}
