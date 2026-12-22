import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { createCapsuleSchema, updateCapsuleSchema } from "@cultureverse/validation";
import { parseWithZod } from "../common/zod";
import {
  type AuthenticatedRequest,
  OptionalAuthGuard,
  RequireAuthGuard,
} from "./auth.guard";
import { CapsulesService } from "./capsules.service";

@Controller("v1/capsules")
export class CapsulesController {
  constructor(@Inject(CapsulesService) private readonly capsules: CapsulesService) {}

  @Get()
  @UseGuards(OptionalAuthGuard)
  async list(@Req() req: AuthenticatedRequest) {
    const items = await this.capsules.list(req.user?.id);
    return { capsules: items };
  }

  @Get(":slug")
  @UseGuards(OptionalAuthGuard)
  async detail(@Param("slug") slug: string, @Req() req: AuthenticatedRequest) {
    return this.capsules.getBySlug(slug, req.user?.id);
  }

  @Post()
  @UseGuards(RequireAuthGuard)
  async create(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const input = parseWithZod(createCapsuleSchema, body);
    return this.capsules.create(req.user!.id, input);
  }

  @Patch(":id")
  @UseGuards(RequireAuthGuard)
  async update(
    @Param("id") id: string,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const input = parseWithZod(updateCapsuleSchema, body);
    return this.capsules.update(id, req.user!.id, input);
  }

  @Delete(":id")
  @UseGuards(RequireAuthGuard)
  async remove(@Param("id") id: string, @Req() req: AuthenticatedRequest) {
    return this.capsules.remove(id, req.user!.id);
  }
}
