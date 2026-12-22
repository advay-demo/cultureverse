import { Inject, Injectable } from "@nestjs/common";
import type { ArchiveResponse } from "@cultureverse/types";
import { PrismaService } from "../infra/prisma.service";

@Injectable()
export class ArchiveService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async getOverview(): Promise<ArchiveResponse> {
    const [countries, decadeGroups, genres, movements, creators, timelineEntities] =
      await Promise.all([
        this.prisma.country.findMany({
          include: { _count: { select: { entities: true } } },
          orderBy: { entities: { _count: "desc" } },
        }),
        this.prisma.entity.groupBy({
          by: ["decade"],
          where: { decade: { not: null } },
          _count: { decade: true },
          orderBy: { decade: "asc" },
        }),
        this.prisma.genre.findMany({
          include: { _count: { select: { entities: true } } },
          orderBy: { entities: { _count: "desc" } },
        }),
        this.prisma.entity.findMany({
          where: { kind: "MOVEMENT" },
          include: { _count: { select: { incomingEdges: true } } },
          orderBy: { year: "asc" },
        }),
        this.prisma.entity.findMany({
          where: { kind: { in: ["PERSON", "ORGANIZATION"] } },
          include: {
            _count: { select: { personCredits: true, incomingEdges: true } },
          },
          orderBy: { personCredits: { _count: "desc" } },
          take: 14,
        }),
        this.prisma.entity.findMany({
          where: {
            year: { not: null },
            kind: { in: ["MOVIE", "TV_SHOW", "ALBUM"] },
          },
          include: {
            entityCountries: {
              include: { country: true },
              orderBy: { isPrimary: "desc" },
              take: 1,
            },
          },
          orderBy: { year: "asc" },
        }),
      ]);

    return {
      countries: countries
        .filter((c) => c._count.entities > 0)
        .map((c) => ({
          key: c.code,
          label: c.name,
          subtitle: c.region ?? undefined,
          count: c._count.entities,
        })),
      decades: decadeGroups
        .filter((g): g is { decade: number; _count: { decade: number } } => g.decade !== null)
        .map((g) => ({
          key: String(g.decade),
          label: `${g.decade}s`,
          count: g._count.decade,
        })),
      genres: genres
        .filter((g) => g._count.entities > 0)
        .map((g) => ({
          key: g.slug,
          label: g.name,
          subtitle: g.description ?? undefined,
          count: g._count.entities,
        })),
      movements: movements.map((m) => ({
        key: m.slug,
        label: m.title,
        subtitle: m.subtitle ?? undefined,
        count: m._count.incomingEdges,
      })),
      creators: creators.map((c) => ({
        key: c.slug,
        label: c.title,
        subtitle: c.subtitle ?? undefined,
        count: Math.max(c._count.personCredits, c._count.incomingEdges),
      })),
      timeline: timelineEntities.map((item) => ({
        year: item.year as number,
        slug: item.slug,
        title: item.title,
        kind: item.kind,
        countryName: item.entityCountries[0]?.country.name ?? null,
        accentTone: item.accentTone,
      })),
    };
  }
}
