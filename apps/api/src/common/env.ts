import "dotenv/config";
import { apiEnvSchema } from "@cultureverse/validation";

export type ApiConfig = ReturnType<typeof loadApiConfig>;

let cachedConfig: ReturnType<typeof apiEnvSchema.parse> | null = null;

export function loadApiConfig() {
  if (!cachedConfig) {
    const parsed = apiEnvSchema.safeParse({
      DATABASE_URL:
        process.env.DATABASE_URL ??
        "postgresql://cultureverse:cultureverse_dev@localhost:5432/cultureverse?schema=public",
      REDIS_URL: process.env.REDIS_URL,
      API_PORT: process.env.API_PORT,
      WEB_ORIGIN: process.env.WEB_ORIGIN,
      SESSION_SECRET: process.env.SESSION_SECRET,
      SESSION_TTL_DAYS: process.env.SESSION_TTL_DAYS,
      ADMIN_API_KEY: process.env.ADMIN_API_KEY,
      GRAPH_CACHE_TTL_SECONDS: process.env.GRAPH_CACHE_TTL_SECONDS,
      RATE_LIMIT_WINDOW_MS: process.env.RATE_LIMIT_WINDOW_MS,
      RATE_LIMIT_MAX_REQUESTS: process.env.RATE_LIMIT_MAX_REQUESTS,
    });
    if (!parsed.success) {
      throw new Error(`Invalid API environment configuration: ${parsed.error.message}`);
    }
    cachedConfig = parsed.data;
  }
  return cachedConfig;
}
