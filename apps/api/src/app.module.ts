import { type MiddlewareConsumer, Module, type NestModule } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { RateLimitGuard } from "./common/rate-limit.guard";
import { RequestLoggerMiddleware } from "./common/request-logger.middleware";
import { InfraModule } from "./infra/infra.module";
import { AfterhoursController } from "./modules/afterhours.controller";
import { AfterhoursService } from "./modules/afterhours.service";
import { ArchiveController } from "./modules/archive.controller";
import { ArchiveService } from "./modules/archive.service";
import { AuthController } from "./modules/auth.controller";
import { OptionalAuthGuard, RequireAuthGuard } from "./modules/auth.guard";
import { AuthService } from "./modules/auth.service";
import { CapsulesController } from "./modules/capsules.controller";
import { CapsulesService } from "./modules/capsules.service";
import { EntitiesController } from "./modules/entities.controller";
import { EntitiesService } from "./modules/entities.service";
import { GraphController } from "./modules/graph.controller";
import { GraphService } from "./modules/graph.service";
import { HealthController } from "./modules/health.controller";
import { IngestionController } from "./modules/ingestion.controller";
import { IngestionService } from "./modules/ingestion.service";
import { SearchController } from "./modules/search.controller";
import { SearchService } from "./modules/search.service";
import { UniverseController } from "./modules/universe.controller";
import { UniverseService } from "./modules/universe.service";

@Module({
  imports: [InfraModule],
  controllers: [
    HealthController,
    AuthController,
    SearchController,
    EntitiesController,
    GraphController,
    AfterhoursController,
    ArchiveController,
    CapsulesController,
    UniverseController,
    IngestionController,
  ],
  providers: [
    AuthService,
    OptionalAuthGuard,
    RequireAuthGuard,
    SearchService,
    EntitiesService,
    GraphService,
    AfterhoursService,
    ArchiveService,
    CapsulesService,
    UniverseService,
    IngestionService,
    {
      provide: APP_GUARD,
      useClass: RateLimitGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestLoggerMiddleware).forRoutes("*");
  }
}
