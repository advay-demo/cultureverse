import { Controller, Get, Inject, Param, Query, Req, UseGuards } from "@nestjs/common";
import { afterhoursQuerySchema } from "@cultureverse/validation";
import { parseWithZod } from "../common/zod";
import { AfterhoursService } from "./afterhours.service";
import { type AuthenticatedRequest, OptionalAuthGuard } from "./auth.guard";

@Controller("v1/afterhours")
export class AfterhoursController {
  constructor(@Inject(AfterhoursService) private readonly afterhours: AfterhoursService) {}

  @Get()
  async listMoods() {
    const moods = await this.afterhours.listMoods();
    return { moods };
  }

  @Get(":moodSlug")
  @UseGuards(OptionalAuthGuard)
  async discover(
    @Param("moodSlug") moodSlug: string,
    @Query() query: Record<string, unknown>,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = parseWithZod(afterhoursQuerySchema, query);
    return this.afterhours.discoverByMood({
      moodSlug,
      decade: parsed.decade,
      country: parsed.country,
      kind: parsed.kind,
      limit: parsed.limit,
      userId: req.user?.id,
    });
  }
}
