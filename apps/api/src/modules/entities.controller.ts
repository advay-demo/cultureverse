import { Controller, Get, Inject, Param } from "@nestjs/common";
import { EntitiesService } from "./entities.service";

@Controller("v1/entities")
export class EntitiesController {
  constructor(@Inject(EntitiesService) private readonly entities: EntitiesService) {}

  @Get(":slug")
  async getEntity(@Param("slug") slug: string) {
    return this.entities.getBySlug(slug);
  }
}
