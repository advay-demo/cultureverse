import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  createTrailSchema,
  recordActivitySchema,
  upsertLibrarySchema,
} from "@cultureverse/validation";
import { parseWithZod } from "../common/zod";
import { type AuthenticatedRequest, RequireAuthGuard } from "./auth.guard";
import { UniverseService } from "./universe.service";

@Controller("v1/me")
@UseGuards(RequireAuthGuard)
export class UniverseController {
  constructor(@Inject(UniverseService) private readonly universe: UniverseService) {}

  @Get("library")
  async getLibrary(@Req() req: AuthenticatedRequest) {
    const entries = await this.universe.getLibrary(req.user!.id);
    return { entries };
  }

  @Post("library")
  async upsertLibrary(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const input = parseWithZod(upsertLibrarySchema, body);
    return this.universe.upsertLibrary(req.user!.id, input.entityId, input.status, input.note);
  }

  @Delete("library/:entityId")
  async removeLibrary(@Param("entityId") entityId: string, @Req() req: AuthenticatedRequest) {
    return this.universe.removeLibrary(req.user!.id, entityId);
  }

  @Get("trails")
  async getTrails(@Req() req: AuthenticatedRequest) {
    const trails = await this.universe.listTrails(req.user!.id);
    return { trails };
  }

  @Post("trails")
  async createTrail(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const input = parseWithZod(createTrailSchema, body);
    return this.universe.createTrail(req.user!.id, input);
  }

  @Post("activity")
  async recordActivity(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const input = parseWithZod(recordActivitySchema, body);
    return this.universe.recordActivity(req.user!.id, input);
  }

  @Get("dna")
  async getDna(@Req() req: AuthenticatedRequest) {
    return this.universe.getDna(req.user!.id);
  }
}
