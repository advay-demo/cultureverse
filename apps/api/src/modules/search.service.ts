import { Inject, Injectable } from "@nestjs/common";
import type { EntityKind, SearchResponse } from "@cultureverse/types";
import type { SearchQueryInput } from "@cultureverse/validation";
import type { Prisma } from "@cultureverse/db";
import { ENTITY_SUMMARY_INCLUDE, toEntitySummary } from "../common/mappers";
import { MetricsService } from "../common/metrics.service";
import { PrismaService } from "../infra/prisma.service";

function decodeCursor(cursor: string | undefined): number {
  if (!cursor) return 0;
  try {
    const decoded = Buffer.from(cursor, "base64url").toString("utf8");
    const parsed = Number.parseInt(decoded, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function encodeCursor(offset: number): string {
  return Buffer.from(String(offset), "utf8").toString("base64url");
}

@Injectable()
export class SearchService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(MetricsService) private readonly metrics: MetricsService,
  ) {}

  async search(query: SearchQueryInput): Promise<SearchResponse> {
    const start = performance.now();
    const offset = decodeCursor(query.cursor);
    const trimmed = query.q.trim();

    const where: Prisma.EntityWhereInput = {};
    if (query.kind) where.kind = query.kind;
    if (query.decade) where.decade = query.decade;
    if (query.country) {
      where.entityCountries = {
        some: {
          country: {
            OR: [
              { code: { equals: query.country, mode: "insensitive" } },
              { name: { contains: query.country, mode: "insensitive" } },
            ],
          },
        },
      };
    }
    if (query.mood) {
      where.entityMoods = {
        some: {
          mood: {
            OR: [
              { slug: { equals: query.mood, mode: "insensitive" } },
              { label: { contains: query.mood, mode: "insensitive" } },
            ],
          },
        },
      };
    }
    if (query.genre) {
      where.entityGenres = {
        some: {
          genre: {
            OR: [
              { slug: { equals: query.genre, mode: "insensitive" } },
              { name: { contains: query.genre, mode: "insensitive" } },
            ],
          },
        },
      };
    }
    if (query.movement) {
      where.outgoingEdges = {
        some: {
          relationshipType: "PART_OF_MOVEMENT",
          targetEntity: {
            slug: query.movement,
          },
        },
      };
    }

    if (trimmed.length > 0) {
      // Fuzzy PostgreSQL matching across title, subtitle, summary, taxonomy, and credits
      const trgmIds = await this.fuzzyMatchIds(trimmed);
      const orConditions: Prisma.EntityWhereInput[] = [
        { title: { contains: trimmed, mode: "insensitive" } },
        { subtitle: { contains: trimmed, mode: "insensitive" } },
        { summary: { contains: trimmed, mode: "insensitive" } },
        {
          entityGenres: {
            some: { genre: { name: { contains: trimmed, mode: "insensitive" } } },
          },
        },
        {
          entityMoods: {
            some: { mood: { label: { contains: trimmed, mode: "insensitive" } } },
          },
        },
        {
          entityCountries: {
            some: { country: { name: { contains: trimmed, mode: "insensitive" } } },
          },
        },
        {
          mediaCredits: {
            some: { personEntity: { title: { contains: trimmed, mode: "insensitive" } } },
          },
        },
      ];
      if (trgmIds.length > 0) {
        orConditions.unshift({ id: { in: trgmIds } });
      }
      where.AND = [...(Array.isArray(where.AND) ? where.AND : []), { OR: orConditions }];
    }

    const [totalEstimate, rows, kindGroups, decadeGroups, countryRows] = await Promise.all([
      this.prisma.entity.count({ where }),
      this.prisma.entity.findMany({
        where,
        include: ENTITY_SUMMARY_INCLUDE,
        orderBy: [{ year: "desc" }, { title: "asc" }],
        skip: offset,
        take: query.limit + 1,
      }),
      this.prisma.entity.groupBy({
        by: ["kind"],
        _count: { kind: true },
        orderBy: { _count: { kind: "desc" } },
      }),
      this.prisma.entity.groupBy({
        by: ["decade"],
        where: { decade: { not: null } },
        _count: { decade: true },
        orderBy: { decade: "desc" },
      }),
      this.prisma.country.findMany({
        include: { _count: { select: { entities: true } } },
        orderBy: { entities: { _count: "desc" } },
        take: 12,
      }),
    ]);

    const hasMore = rows.length > query.limit;
    const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
    const items = pageRows.map(toEntitySummary);

    // Light client-safe ordering boost for exact / prefix matches on query text
    if (trimmed.length > 0) {
      const needle = trimmed.toLowerCase();
      items.sort((a, b) => {
        const score = (title: string) => {
          const lower = title.toLowerCase();
          if (lower === needle) return 0;
          if (lower.startsWith(needle)) return 1;
          if (lower.includes(needle)) return 2;
          return 3;
        };
        return score(a.title) - score(b.title);
      });
    }

    const tookMs = Number((performance.now() - start).toFixed(2));
    this.metrics.recordSearchLatency(tookMs);

    return {
      items,
      nextCursor: hasMore ? encodeCursor(offset + query.limit) : null,
      totalEstimate,
      tookMs,
      facets: {
        kinds: kindGroups.map((g) => ({ kind: g.kind as EntityKind, count: g._count.kind })),
        decades: decadeGroups
          .filter((g): g is { decade: number; _count: { decade: number } } => g.decade !== null)
          .map((g) => ({ decade: g.decade, count: g._count.decade })),
        countries: countryRows
          .filter((c) => c._count.entities > 0)
          .map((c) => ({ code: c.code, name: c.name, count: c._count.entities })),
      },
    };
  }

  private async fuzzyMatchIds(term: string): Promise<string[]> {
    if (term.length < 3) return [];
    try {
      const rows = await this.prisma.$queryRaw<{ id: string }[]>`
        SELECT id
        FROM entities
        WHERE similarity(title, ${term}) > 0.22
           OR similarity(COALESCE(subtitle, ''), ${term}) > 0.25
        ORDER BY GREATEST(similarity(title, ${term}), similarity(COALESCE(subtitle, ''), ${term})) DESC
        LIMIT 30
      `;
      return rows.map((row) => row.id);
    } catch {
      // Gracefully fall back if pg_trgm extension is not enabled yet
      return [];
    }
  }
}
