import { Inject, Injectable, ServiceUnavailableException } from "@nestjs/common";
import type { IngestionJobDto, ProvenanceSource } from "@cultureverse/types";
import { PrismaService } from "../infra/prisma.service";
import { RedisService } from "../infra/redis.service";

@Injectable()
export class IngestionService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(RedisService) private readonly redis: RedisService,
  ) {}

  async listJobs(limit = 40): Promise<IngestionJobDto[]> {
    const rows = await this.prisma.ingestionJob.findMany({
      orderBy: { createdAt: "desc" },
      take: Math.min(100, Math.max(1, limit)),
    });
    return rows.map((row) => ({
      id: row.id,
      provider: row.provider,
      jobType: row.jobType,
      targetExternalId: row.targetExternalId,
      status: row.status,
      attempts: row.attempts,
      errorMessage: row.errorMessage,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    }));
  }

  async enqueue(input: {
    provider: ProvenanceSource;
    jobType: string;
    targetExternalId: string;
  }): Promise<IngestionJobDto> {
    const record = await this.prisma.ingestionJob.create({
      data: {
        provider: input.provider,
        jobType: input.jobType,
        targetExternalId: input.targetExternalId,
        status: "QUEUED",
        payload: input,
      },
    });

    const queued = await this.redis.enqueueIngestionJob(
      input.jobType,
      {
        ingestionJobId: record.id,
        provider: input.provider,
        jobType: input.jobType,
        targetExternalId: input.targetExternalId,
      },
      record.id,
    );

    if (!queued) {
      await this.prisma.ingestionJob.update({
        where: { id: record.id },
        data: {
          status: "FAILED",
          errorMessage: "Redis queue is unavailable. Start Redis and the worker to process jobs.",
        },
      });
      throw new ServiceUnavailableException("Redis queue is unavailable right now.");
    }

    return {
      id: record.id,
      provider: record.provider,
      jobType: record.jobType,
      targetExternalId: record.targetExternalId,
      status: record.status,
      attempts: record.attempts,
      errorMessage: record.errorMessage,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
      completedAt: null,
    };
  }
}
