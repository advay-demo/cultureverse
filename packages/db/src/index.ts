import { PrismaClient } from "@prisma/client";

export * from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  cultureversePrisma?: PrismaClient;
};

export function createPrismaClient(databaseUrl?: string): PrismaClient {
  if (databaseUrl) {
    return new PrismaClient({
      datasources: { db: { url: databaseUrl } },
    });
  }
  if (!globalForPrisma.cultureversePrisma) {
    globalForPrisma.cultureversePrisma = new PrismaClient();
  }
  return globalForPrisma.cultureversePrisma;
}
