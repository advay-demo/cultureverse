import { Controller, Get, Inject } from "@nestjs/common";
import { ArchiveService } from "./archive.service";

@Controller("v1/archive")
export class ArchiveController {
  constructor(@Inject(ArchiveService) private readonly archive: ArchiveService) {}

  @Get()
  async overview() {
    return this.archive.getOverview();
  }
}
