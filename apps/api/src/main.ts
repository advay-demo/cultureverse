import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { loadApiConfig } from "./common/env";
import { JsonExceptionFilter } from "./common/http-exception.filter";

async function bootstrap() {
  const config = loadApiConfig();
  const app = await NestFactory.create(AppModule, { logger: ["error", "warn", "log"] });

  app.use(helmet());
  app.use(cookieParser());
  app.useGlobalFilters(new JsonExceptionFilter());

  const allowedOrigins = config.WEB_ORIGIN.split(",").map((origin) => origin.trim());
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Admin-Api-Key", "X-Request-Id"],
  });

  await app.listen(config.API_PORT);
  console.log(
    JSON.stringify({
      level: "info",
      event: "api_started",
      port: config.API_PORT,
      origins: allowedOrigins,
    }),
  );
}

bootstrap().catch((error) => {
  console.error("Failed to start Cultureverse API:", error);
  process.exitCode = 1;
});
