import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type {
  ActivityType,
  CulturalDnaBreakdownItem,
  CulturalDnaReport,
  EntitySummary,
  LibraryEntryDto,
  LibraryStatus,
  TrailSummary,
} from "@cultureverse/types";
import type { Prisma } from "@cultureverse/db";
import { ENTITY_SUMMARY_INCLUDE, toEntitySummary } from "../common/mappers";
import { PrismaService } from "../infra/prisma.service";

export interface DnaLibraryInput {
  status: LibraryStatus;
  createdAt: Date;
  entity: Pick<EntitySummary, "kind" | "decade" | "countryName" | "moods">;
  creators: string[];
}

export interface DnaActivityInput {
  activityType: ActivityType;
  createdAt: Date;
}

function toBreakdown(counts: Map<string, number>, maxItems = 6): CulturalDnaBreakdownItem[] {
  const total = [...counts.values()].reduce((acc, value) => acc + value, 0);
  if (total === 0) return [];
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, maxItems)
    .map(([label, count]) => ({
      label,
      count,
      share: Math.round((count / total) * 100),
    }));
}

/**
 * Computes Cultural DNA strictly from explicit user activity (saved, consumed, trails, capsules).
 * Single views or clicks are never used to infer affinity or claim a user "loves" something.
 */
export function computeCulturalDna(params: {
  library: DnaLibraryInput[];
  activity: DnaActivityInput[];
  trailCount: number;
  capsuleCount: number;
}): CulturalDnaReport {
  const { library, activity, trailCount, capsuleCount } = params;
  const saved = library.filter((entry) => entry.status === "SAVED").length;
  const consumed = library.filter((entry) => entry.status === "CONSUMED").length;

  const mediaCounts = new Map<string, number>();
  const decadeCounts = new Map<string, number>();
  const countryCounts = new Map<string, number>();
  const moodCounts = new Map<string, number>();
  const creatorCounts = new Map<string, number>();

  // Weight consumed slightly above saved only for explicit ordering clarity, still integer counts
  for (const entry of library) {
    const mediaLabel = entry.entity.kind.replace(/_/g, " ");
    mediaCounts.set(mediaLabel, (mediaCounts.get(mediaLabel) ?? 0) + 1);
    if (entry.entity.decade) {
      const decadeLabel = `${entry.entity.decade}s`;
      decadeCounts.set(decadeLabel, (decadeCounts.get(decadeLabel) ?? 0) + 1);
    }
    if (entry.entity.countryName) {
      countryCounts.set(
        entry.entity.countryName,
        (countryCounts.get(entry.entity.countryName) ?? 0) + 1,
      );
    }
    for (const mood of entry.entity.moods) {
      moodCounts.set(mood, (moodCounts.get(mood) ?? 0) + 1);
    }
    for (const creator of entry.creators) {
      creatorCounts.set(creator, (creatorCounts.get(creator) ?? 0) + 1);
    }
  }

  // Monthly change timeline derived from explicit timestamps
  const monthsMap = new Map<string, { saved: number; consumed: number; graphExplores: number }>();
  const monthKey = (date: Date) =>
    `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;

  for (const entry of library) {
    const key = monthKey(entry.createdAt);
    const bucket = monthsMap.get(key) ?? { saved: 0, consumed: 0, graphExplores: 0 };
    if (entry.status === "SAVED") bucket.saved += 1;
    if (entry.status === "CONSUMED") bucket.consumed += 1;
    monthsMap.set(key, bucket);
  }
  for (const event of activity) {
    if (event.activityType !== "GRAPH_EXPAND" && event.activityType !== "TRAIL_SAVE") continue;
    const key = monthKey(event.createdAt);
    const bucket = monthsMap.get(key) ?? { saved: 0, consumed: 0, graphExplores: 0 };
    bucket.graphExplores += 1;
    monthsMap.set(key, bucket);
  }

  const timeline = [...monthsMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([month, counts]) => ({ month, ...counts }));

  const explicitActions = saved + consumed + trailCount + capsuleCount;
  const summaryNote =
    explicitActions === 0
      ? "Your Cultural DNA starts blank. Save or mark items consumed to build a factual profile — casual browsing is never guessed as taste."
      : `Built strictly from ${saved} saved item${saved === 1 ? "" : "s"}, ${consumed} consumed item${consumed === 1 ? "" : "s"}, ${trailCount} saved trail${trailCount === 1 ? "" : "s"}, and ${capsuleCount} capsule${capsuleCount === 1 ? "" : "s"}. Single views are never treated as favorites.`;

  return {
    generatedAt: new Date().toISOString(),
    summaryNote,
    totals: {
      saved,
      consumed,
      trails: trailCount,
      capsules: capsuleCount,
      explicitActions,
    },
    mediaBalance: toBreakdown(mediaCounts),
    decades: toBreakdown(decadeCounts),
    countries: toBreakdown(countryCounts),
    moods: toBreakdown(moodCounts),
    creators: toBreakdown(creatorCounts),
    timeline,
  };
}

@Injectable()
export class UniverseService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async getLibrary(userId: string): Promise<LibraryEntryDto[]> {
    const entries = await this.prisma.userLibrary.findMany({
      where: { userId },
      include: {
        entity: { include: ENTITY_SUMMARY_INCLUDE },
      },
      orderBy: { updatedAt: "desc" },
    });

    return entries.map((entry) => ({
      id: entry.id,
      status: entry.status,
      note: entry.note,
      createdAt: entry.createdAt.toISOString(),
      updatedAt: entry.updatedAt.toISOString(),
      entity: toEntitySummary(entry.entity),
    }));
  }

  async upsertLibrary(
    userId: string,
    entityId: string,
    status: LibraryStatus,
    note?: string,
  ): Promise<LibraryEntryDto> {
    const entity = await this.prisma.entity.findUnique({ where: { id: entityId } });
    if (!entity) {
      throw new NotFoundException("Entity not found.");
    }

    const saved = await this.prisma.$transaction(async (tx) => {
      const entry = await tx.userLibrary.upsert({
        where: { userId_entityId: { userId, entityId } },
        update: { status, note: note ?? null },
        create: { userId, entityId, status, note: note ?? null },
        include: { entity: { include: ENTITY_SUMMARY_INCLUDE } },
      });
      await tx.userActivity.create({
        data: {
          userId,
          entityId,
          activityType: status === "CONSUMED" ? "CONSUME" : "SAVE",
          metadata: { status },
        },
      });
      return entry;
    });

    return {
      id: saved.id,
      status: saved.status,
      note: saved.note,
      createdAt: saved.createdAt.toISOString(),
      updatedAt: saved.updatedAt.toISOString(),
      entity: toEntitySummary(saved.entity),
    };
  }

  async removeLibrary(userId: string, entityId: string): Promise<{ ok: true }> {
    await this.prisma.userLibrary.deleteMany({
      where: { userId, entityId },
    });
    return { ok: true };
  }

  async listTrails(userId: string): Promise<TrailSummary[]> {
    const trails = await this.prisma.trail.findMany({
      where: { userId },
      include: {
        steps: {
          include: { entity: { include: ENTITY_SUMMARY_INCLUDE } },
          orderBy: { position: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return trails.map((trail) => ({
      id: trail.id,
      title: trail.title,
      description: trail.description,
      isPublic: trail.isPublic,
      createdAt: trail.createdAt.toISOString(),
      steps: trail.steps.map((step) => ({
        position: step.position,
        note: step.note,
        relationshipFromPrev: step.relationshipFromPrev,
        entity: toEntitySummary(step.entity),
      })),
    }));
  }

  async createTrail(
    userId: string,
    input: {
      title: string;
      description?: string;
      isPublic: boolean;
      steps: { entityId: string; note?: string; relationshipFromPrev?: string }[];
    },
  ): Promise<TrailSummary> {
    const created = await this.prisma.$transaction(async (tx) => {
      const trail = await tx.trail.create({
        data: {
          userId,
          title: input.title,
          description: input.description ?? null,
          isPublic: input.isPublic,
          steps: {
            create: input.steps.map((step, index) => ({
              entityId: step.entityId,
              position: index + 1,
              note: step.note ?? null,
              relationshipFromPrev: step.relationshipFromPrev ?? null,
            })),
          },
        },
        include: {
          steps: {
            include: { entity: { include: ENTITY_SUMMARY_INCLUDE } },
            orderBy: { position: "asc" },
          },
        },
      });
      await tx.userActivity.create({
        data: {
          userId,
          entityId: input.steps[0]?.entityId ?? null,
          activityType: "TRAIL_SAVE",
          metadata: { trailId: trail.id, stepCount: input.steps.length },
        },
      });
      return trail;
    });

    return {
      id: created.id,
      title: created.title,
      description: created.description,
      isPublic: created.isPublic,
      createdAt: created.createdAt.toISOString(),
      steps: created.steps.map((step) => ({
        position: step.position,
        note: step.note,
        relationshipFromPrev: step.relationshipFromPrev,
        entity: toEntitySummary(step.entity),
      })),
    };
  }

  async recordActivity(
    userId: string,
    input: { entityId?: string; activityType: ActivityType; metadata?: Record<string, unknown> },
  ) {
    await this.prisma.userActivity.create({
      data: {
        userId,
        entityId: input.entityId ?? null,
        activityType: input.activityType,
        metadata: (input.metadata ?? {}) as Prisma.InputJsonValue,
      },
    });
    return { ok: true };
  }

  async getDna(userId: string): Promise<CulturalDnaReport> {
    const [libraryRows, activityRows, trailCount, capsuleCount] = await Promise.all([
      this.prisma.userLibrary.findMany({
        where: { userId },
        include: {
          entity: {
            include: {
              ...ENTITY_SUMMARY_INCLUDE,
              mediaCredits: {
                include: { personEntity: { select: { title: true } } },
                take: 4,
              },
            },
          },
        },
      }),
      this.prisma.userActivity.findMany({
        where: { userId },
        select: { activityType: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      }),
      this.prisma.trail.count({ where: { userId } }),
      this.prisma.capsule.count({ where: { curatorId: userId } }),
    ]);

    return computeCulturalDna({
      library: libraryRows.map((row) => ({
        status: row.status,
        createdAt: row.createdAt,
        entity: toEntitySummary(row.entity),
        creators: row.entity.mediaCredits.map((c) => c.personEntity.title),
      })),
      activity: activityRows,
      trailCount,
      capsuleCount,
    });
  }
}
