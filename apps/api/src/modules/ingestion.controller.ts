import { timingSafeEqual } from "node:crypto";
import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Inject,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { enqueueIngestionSchema } from "@cultureverse/validation";
import { loadApiConfig } from "../common/env";
import { parseWithZod } from "../common/zod";
import { type AuthenticatedRequest, OptionalAuthGuard } from "./auth.guard";
import { IngestionService } from "./ingestion.service";

function assertAdminOrKey(req: AuthenticatedRequest) {
  if (req.user?.role === "ADMIN") return;
  const configuredKey = loadApiConfig().ADMIN_API_KEY;
  const supplied = req.headers["x-admin-api-key"];
  if (configuredKey && typeof supplied === "string") {
    const a = Buffer.from(configuredKey, "utf8");
    const b = Buffer.from(supplied, "utf8");
    if (a.length === b.length && timingSafeEqual(a, b)) {
      return;
    }
  }
  throw new ForbiddenException("Admin role or valid x-admin-api-key header required.");
}

@Controller("v1/ingestion")
@UseGuards(OptionalAuthGuard)
export class IngestionController {
  constructor(@Inject(IngestionService) private readonly ingestion: IngestionService) {}

  @Get("jobs")
  async listJobs(@Req() req: AuthenticatedRequest) {
    assertAdminOrKey(req);
    const jobs = await this.ingestion.listJobs();
    return { jobs };
  }

  @Post("enqueue")
  async enqueue(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    assertAdminOrKey(req);
    const input = parseWithZod(enqueueIngestionSchema, body);
    return this.ingestion.enqueue(input);
  }
}
