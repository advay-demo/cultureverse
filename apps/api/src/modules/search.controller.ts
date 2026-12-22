import { Controller, Get, Inject, Query } from "@nestjs/common";
import { searchQuerySchema } from "@cultureverse/validation";
import { parseWithZod } from "../common/zod";
import { SearchService } from "./search.service";

@Controller("v1/search")
export class SearchController {
  constructor(@Inject(SearchService) private readonly searchService: SearchService) {}

  @Get()
  async search(@Query() query: Record<string, unknown>) {
    const parsed = parseWithZod(searchQuerySchema, query);
    return this.searchService.search(parsed);
  }
}
