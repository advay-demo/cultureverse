import { Injectable, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { PrismaClient } from "@cultureverse/db";
import { loadApiConfig } from "../common/env";

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    const config = loadApiConfig();
    super({
      datasources: {
        db: { url: config.DATABASE_URL },
      },
    });
  }

  async onModuleInit() {
    try {
      await this.$connect();
    } catch (error) {
      console.warn(
        JSON.stringify({
          level: "warn",
          event: "db_initial_connect_failed",
          message: error instanceof Error ? error.message : String(error),
        }),
      );
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  async ping(): Promise<boolean> {
    try {
      await this.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }
}
