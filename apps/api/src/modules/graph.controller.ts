import { Controller, Get, Inject, Param, Query } from "@nestjs/common";
import { graphQuerySchema } from "@cultureverse/validation";
import { parseWithZod } from "../common/zod";
import { GraphService } from "./graph.service";

@Controller("v1/graph")
export class GraphController {
  constructor(@Inject(GraphService) private readonly graphService: GraphService) {}

  @Get(":slug")
  async traverse(@Param("slug") slug: string, @Query() query: Record<string, unknown>) {
    const parsed = parseWithZod(graphQuerySchema, query);
    return this.graphService.traverse(slug, parsed);
  }
}
