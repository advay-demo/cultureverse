import { Injectable, type OnModuleDestroy } from "@nestjs/common";
import { Queue } from "bullmq";
import Redis from "ioredis";
import { loadApiConfig } from "../common/env";

export const INGESTION_QUEUE_NAME = "cultureverse-ingestion";

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly client: Redis;
  private queue: Queue | null = null;
  private isReady = false;

  constructor() {
    const config = loadApiConfig();
    this.client = new Redis(config.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      retryStrategy: (times) => Math.min(times * 1000, 10000),
    });

    this.client.on("ready", () => {
      this.isReady = true;
    });
    this.client.on("close", () => {
      this.isReady = false;
    });
    this.client.on("error", () => {
      this.isReady = false;
    });

    // Attempt connection in background without failing startup
    this.client.connect().catch(() => {
      this.isReady = false;
    });
  }

  async ping(): Promise<boolean> {
    if (!this.isReady) return false;
    try {
      const pong = await this.client.ping();
      return pong === "PONG";
    } catch {
      return false;
    }
  }

  async getJson<T>(key: string): Promise<T | null> {
    if (!this.isReady) return null;
    try {
      const raw = await this.client.get(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }

  async setJson(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    if (!this.isReady) return;
    try {
      await this.client.set(key, JSON.stringify(value), "EX", ttlSeconds);
    } catch {
      // Cache failures must never block discovery responses
    }
  }

  async incrWithExpiry(key: string, ttlSeconds: number): Promise<number | null> {
    if (!this.isReady) return null;
    try {
      const count = await this.client.incr(key);
      if (count === 1) {
        await this.client.expire(key, ttlSeconds);
      }
      return count;
    } catch {
      return null;
    }
  }

  async enqueueIngestionJob(jobName: string, data: Record<string, unknown>, jobId: string): Promise<boolean> {
    if (!this.isReady) return false;
    if (!this.queue) {
      const config = loadApiConfig();
      this.queue = new Queue(INGESTION_QUEUE_NAME, {
        connection: { url: config.REDIS_URL },
      });
    }
    await this.queue.add(jobName, data, {
      jobId,
      attempts: 3,
      backoff: { type: "exponential", delay: 2000 },
      removeOnComplete: 200,
      removeOnFail: 200,
    });
    return true;
  }

  async onModuleDestroy() {
    if (this.queue) {
      await this.queue.close().catch(() => undefined);
    }
    this.client.disconnect();
  }
}
